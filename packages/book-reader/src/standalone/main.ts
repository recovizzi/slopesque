// The reader of a downloaded or published book (a classic script: it runs from `file://`). The page `bookPage`
// writes holds the manifest in `<script type="application/json" id="mph-manifest">` (else the address of its
// `<meta name="mph-manifest">`, else `manifest.json` next to it) and the reader's place `#mph-book` (page.ts). The reader reads the manifest, sets the page's language and
// title, mounts the engine (or the 2D reader without WebGL 2), its controls, its sound, the hidden text of the pages,
// and keeps the address `#page-N` up to date. `?test=1`: the test mode.
import './reader.css';
import './share.css';
import './share-tiles.css';
import '../audio/control.css';
import { FADE_MS } from '../audio/book-audio.js';
import { engineDims, pageOfPosition, positionOfPage, spreadView, type BookDims } from '../book/layout.js';
import { readManifest } from '../book/manifest.js';
import type { EngineBook } from '../book/source.js';
import { spreadText } from '../book/text.js';
import { BookEngine } from '../engine/engine.js';
import { placeOf } from '../engine/place.js';
import { spreadLabel, word } from '../i18n.js';
import { webgl2Available } from '../support.js';
import { mountControls } from './controls.js';
import { mountFlatReader } from './flat-reader.js';
import { sharedOf } from './share-targets.js';
import { manifestSource, readerHost } from './page.js';
import { flatHost, mountReaderSound, type ReaderSound } from './sound.js';
import { watchPage } from './watch.js';

async function manifest(): Promise<unknown> {
  const from = manifestSource(document);
  if ('inline' in from) return JSON.parse(from.inline);
  const r = await fetch(from.url);
  return r.json();
}

/** The position an address names (`#page-7`); null when it names none, or a page out of the book. */
function anchored(d: BookDims): number | null {
  const m = /^#page-(\d+)$/.exec(location.hash);
  return m ? positionOfPage(d, Number(m[1])) : null;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  parent.append(e);
  return e;
}

function start(book: EngineBook): void {
  document.documentElement.lang = book.lang;
  document.title = book.title;
  const host = readerHost(document);
  const root = element('div', 'mph-root', host);
  const d = engineDims(book, book.preset);
  const params = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const first = anchored(d) ?? (book.presentation.startClosed ? 0 : 1);
  const sr = element('div', 'mph-sr', root);
  sr.setAttribute('aria-live', 'polite');
  const label = (p: number) => spreadLabel(book.lang, spreadView(d, p), 2 * d.sheets);
  let controls: ReturnType<typeof mountControls> | null = null;
  let sound: ReaderSound | null = null;
  const base = document.baseURI;
  const spread = (p: number) => {
    sr.textContent = spreadText(book, d, p).join('\n');
    controls?.setLabel(label(p));
    const page = pageOfPosition(d, p);
    history.replaceState(null, '', page === null ? location.pathname + location.search : `#page-${page}`);
  };
  const show = { nav: book.presentation.showNavButtons, indicator: book.presentation.showPageIndicator };
  // « Partager » only on a page that has its own address: the published book, never a file or an archive
  const shared = sharedOf(document);

  const flat = (from: number, why: string | null) => {
    if (why) element('div', 'mph-message', root).textContent = why;
    const host = flatHost(() => placeOf(d, r.position(), false, 'right'));
    const r = mountFlatReader(root, book, d, from, reduced, p => {
      spread(p);
      host.send({ type: 'place', slots: host.place() });
    });
    spread(r.position());
    const started = sound?.audio.snapshot().started ?? false;
    sound?.dispose();
    sound = mountReaderSound(host, book, base, started);
    controls?.dispose();
    controls = mountControls(root, book.lang, r, show, sound?.control ?? null, shared);
    controls.setLabel(label(r.position()));
    watchPage({
      hash() {
        const p = anchored(d);
        if (p !== null && p !== r.position()) r.goTo(p);
      },
      visible: shown => host.send({ type: shown ? 'resume' : 'pause', fadeMs: FADE_MS }),
    });
  };
  if (!webgl2Available()) return flat(first, word(book.lang, 'noWebgl'));

  const canvas = element('canvas', 'mph-canvas', root);
  canvas.tabIndex = 0;
  const loading = element('div', 'mph-loading', root);
  const bar = element('span', '', loading);
  let engine: BookEngine;
  try {
    engine = new BookEngine({
      canvas,
      book,
      keys: window,
      test: params.get('test') === '1',
      reducedMotion: reduced,
      mobile: matchMedia('(pointer: coarse)').matches,
      start: first,
    });
  } catch {
    // WebGL 2 announced but refused (a policy, a lost GPU): the 2D reader
    canvas.remove();
    loading.remove();
    return flat(first, word(book.lang, 'noWebgl'));
  }
  const unwatch = watchPage({
    hash() {
      const p = anchored(d);
      if (p !== null && p !== engine.reading.position) engine.goTo(p);
    },
    visible: shown => (shown ? engine.resume() : engine.pause()),
  });
  sound = mountReaderSound(engine, book, base);
  controls = mountControls(root, book.lang, engine, show, sound?.control ?? null, shared);
  controls.setLabel(label(engine.reading.position));
  engine.on(e => {
    if (e.type === 'loading') bar.style.width = `${Math.round(e.progress * 100)}%`;
    if (e.type === 'arrived') loading.remove();
    if (e.type === 'spread') spread(e.position);
    if (e.type === 'fallback') {
      const at = engine.reading.position;
      unwatch();
      engine.dispose();
      canvas.remove();
      flat(at, word(book.lang, 'contextLost'));
    }
  });
}

manifest()
  .then(raw => start(readManifest(raw, document.baseURI)))
  .catch((e: unknown) => {
    const box = element('div', 'mph-message', document.body);
    box.textContent = e instanceof Error ? e.message : String(e);
  });
