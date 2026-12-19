// The reader's controls (spec « Commandes du lecteur », F-160): ◀, the page indicator, ▶, the sound (its own control,
// audio/control.ts), zoom − and +, full screen, and « Partager » on a published book (share.ts: in the bar on a
// computer, alone in the top right corner on a phone, where the bar is already full); in the book's language; hidden
// after 3 s without the pointer moving (on a computer), kept while the keyboard is used. No editing, no « Signaler ».
// Plain DOM: the reader has no React.
import { word, type Lang } from '../i18n.js';
import { mountShare } from './share.js';
import type { Shared } from './share-targets.js';

/** What the buttons ask of the reader. Each is called through this object (`a.next()`), never detached: a class's
 *  methods keep their `this` (the 3D engine gives its own; the 2D reader, plain functions). */
export interface ControlActions {
  prev(): void;
  next(): void;
  zoomIn(): void;
  zoomOut(): void;
}

export interface Controls {
  setLabel(text: string): void;
  dispose(): void;
}

const HIDE_MS = 3000;
/** At this width or less (a phone), « Partager » leaves the bar for the top right corner. */
const NARROW = '(max-width: 560px)';

/** The full-screen mark, drawn (no font has it everywhere): four corners. */
function fullScreenMark(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  svg.append(path);
  return svg;
}

function button(label: string, glyph: string | SVGSVGElement, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'mph-button';
  b.append(glyph);
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}

export function mountControls(
  root: HTMLElement,
  lang: Lang,
  a: ControlActions,
  show: { nav: boolean; indicator: boolean },
  sound: HTMLElement | null = null,
  shared: Shared | null = null,
): Controls {
  const bar = document.createElement('div');
  bar.className = 'mph-controls';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', word(lang, 'controls'));
  const indicator = document.createElement('span');
  indicator.className = 'mph-indicator';
  indicator.setAttribute('aria-live', 'polite');
  const full = button(word(lang, 'fullScreen'), fullScreenMark(), () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.requestFullscreen?.();
  });
  if (show.nav) bar.append(button(word(lang, 'previous'), '◀', () => a.prev()));
  if (show.indicator) bar.append(indicator);
  if (show.nav) bar.append(button(word(lang, 'next'), '▶', () => a.next()));
  if (sound) bar.append(sound);
  bar.append(
    button(word(lang, 'zoomOut'), '−', () => a.zoomOut()),
    button(word(lang, 'zoomIn'), '+', () => a.zoomIn()),
    full,
  );
  root.append(bar);
  const fullChange = () => {
    const on = !!document.fullscreenElement;
    full.title = word(lang, on ? 'exitFullScreen' : 'fullScreen');
    full.setAttribute('aria-label', full.title);
  };
  document.addEventListener('fullscreenchange', fullChange);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let keyboard = false;
  let held = false;
  const hide = () => {
    if (!keyboard && !held && !bar.matches(':hover')) bar.dataset.hidden = 'true';
  };
  // the controls stay while the share menu is open, and wait their 3 s again once it closes
  const share =
    shared &&
    mountShare(root, lang, shared, open => {
      held = open;
      bar.dataset.hidden = 'false';
      if (timer) clearTimeout(timer);
      timer = setTimeout(hide, HIDE_MS);
    });
  const narrow = matchMedia(NARROW);
  const place = () => {
    if (!share) return;
    share.button.classList.toggle('mph-share-corner', narrow.matches);
    if (narrow.matches) root.append(share.button);
    else bar.append(share.button);
  };
  place();
  narrow.addEventListener('change', place);
  const wake = (e: Event) => {
    keyboard = e.type === 'keydown';
    bar.dataset.hidden = 'false';
    if (timer) clearTimeout(timer);
    timer = setTimeout(hide, HIDE_MS);
  };
  window.addEventListener('pointermove', wake);
  window.addEventListener('keydown', wake);
  timer = setTimeout(hide, HIDE_MS);
  return {
    setLabel(text) {
      indicator.textContent = text;
    },
    dispose() {
      if (timer) clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
      document.removeEventListener('fullscreenchange', fullChange);
      narrow.removeEventListener('change', place);
      share?.dispose();
      bar.remove();
    },
  };
}
