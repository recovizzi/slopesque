// « Partager », on a published book only (share-targets.ts reads its address): the button, and the menu it opens — a
// modal dialog, a sheet from the bottom on a phone, a popover over the button on a computer (reader.css) —: the book's
// title and address, then a row of round marks scrolled sideways: « Copier le lien » first, alone before a thin line,
// then the targets (links to their share pages: nothing is sent before the reader picks one), then « Plus… », the
// system's own share sheet where the browser has one. Escape, a click outside or « Fermer » close it; the focus goes
// back to the button. Plain DOM, like the controls.
import { word, type Lang } from '../i18n.js';
import { mark } from './share-icons.js';
import { scrollRow } from './share-row.js';
import { opensTab, targetsFor, type Shared } from './share-targets.js';

/** How long « Lien copié » stays on the copy mark. */
const DONE_MS = 2000;

export interface ShareMenu {
  /** The « Partager » button: the controls place it (in their bar, or alone in a corner). */
  readonly button: HTMLButtonElement;
  dispose(): void;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  return e;
}

/** A round mark and its name under it, inside a button or a link of the row. */
function tile<T extends HTMLElement>(host: T, id: string, glyph: SVGSVGElement, name: string): T {
  host.classList.add('mph-share-target');
  host.dataset.target = id;
  const round = element('span', 'mph-share-tile');
  round.append(glyph);
  const label = element('span', 'mph-share-name');
  label.textContent = name;
  host.append(round, label);
  return host;
}

/** The system's share sheet, when the browser has one that takes this page. */
function systemShare(data: ShareData): boolean {
  if (typeof navigator.share !== 'function') return false;
  return typeof navigator.canShare !== 'function' || navigator.canShare(data);
}

/** The button and its menu, mounted in `root`; `held(open)` keeps the controls shown while the menu is open. */
export function mountShare(root: HTMLElement, lang: Lang, shared: Shared, held: (open: boolean) => void): ShareMenu {
  const touch = matchMedia('(pointer: coarse)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const button = element('button', 'mph-button mph-share');
  button.type = 'button';
  button.title = word(lang, 'share');
  button.setAttribute('aria-label', word(lang, 'share'));
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  const label = element('span', 'mph-share-label');
  label.textContent = word(lang, 'share');
  button.append(mark('share', 18), label);

  const dialog = element('dialog', 'mph-share-sheet');
  dialog.setAttribute('aria-labelledby', 'mph-share-heading');
  const body = element('div', 'mph-share-body');
  const head = element('div', 'mph-share-head');
  const titles = element('div', 'mph-share-titles');
  const heading = element('h2', 'mph-share-heading');
  heading.id = 'mph-share-heading';
  heading.textContent = word(lang, 'shareBook');
  const book = element('p', 'mph-share-book');
  book.textContent = shared.title;
  const address = element('input', 'mph-share-address');
  address.readOnly = true;
  address.tabIndex = -1;
  address.value = shared.url;
  address.setAttribute('aria-label', word(lang, 'address'));
  titles.append(heading, book, address);
  const close = element('button', 'mph-share-close');
  close.type = 'button';
  close.title = word(lang, 'close');
  close.setAttribute('aria-label', word(lang, 'close'));
  close.append(mark('close', 18));
  head.append(titles, close);

  const row = element('div', 'mph-share-row');
  const copy = tile(element('button', ''), 'copy', mark('link'), word(lang, 'copyLink'));
  copy.type = 'button';
  copy.autofocus = true;
  const line = element('span', 'mph-share-divider');
  line.setAttribute('role', 'separator');
  line.setAttribute('aria-orientation', 'vertical');
  const list = element('ul', 'mph-share-list');
  list.setAttribute('aria-label', word(lang, 'shareTargets'));
  for (const { target, href } of targetsFor(shared, lang, touch)) {
    const name = target.name(lang);
    const a = tile(element('a', ''), target.id, mark(target.id), name);
    a.href = href;
    a.setAttribute('aria-label', word(lang, target.verb, { name }));
    if (opensTab(href)) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    a.addEventListener('click', () => dialog.close());
    const item = element('li', '');
    item.append(a);
    list.append(item);
  }
  const data: ShareData = { title: shared.title, url: shared.url };
  if (systemShare(data)) {
    const more = tile(element('button', ''), 'more', mark('more'), word(lang, 'more'));
    more.type = 'button';
    more.title = word(lang, 'moreApps');
    more.addEventListener('click', () => {
      navigator.share(data).then(
        () => dialog.close(),
        (e: unknown) => {
          // the reader closed the system's sheet: back to ours
          if (!(e instanceof DOMException && e.name === 'AbortError')) say(word(lang, 'shareFailed'), true);
        },
      );
    });
    const item = element('li', '');
    item.append(more);
    list.append(item);
  }
  const frame = element('div', 'mph-share-scroller');
  frame.append(list);
  const scroller = scrollRow(frame, list, reduced);
  row.append(copy, line, frame);
  const status = element('p', 'mph-share-status');
  status.setAttribute('role', 'status');
  body.append(head, row, status);
  dialog.append(body);
  root.append(dialog);

  /** A word for screen readers; shown too when it is a problem (the copy's success shows on its mark). */
  function say(text: string, shown: boolean) {
    status.textContent = text;
    status.dataset.shown = String(shown);
  }

  let done: ReturnType<typeof setTimeout> | null = null;
  const copyName = copy.querySelector('.mph-share-name')!;
  const copied = (yes: boolean) => {
    copy.dataset.done = String(yes);
    copyName.textContent = word(lang, yes ? 'linkCopied' : 'copyLink');
    copy.querySelector('svg')!.replaceWith(mark(yes ? 'done' : 'link'));
  };
  copy.addEventListener('click', () => {
    const fail = () => {
      address.focus();
      address.select();
      say(word(lang, 'copyFailed'), true);
    };
    if (!navigator.clipboard?.writeText) return fail();
    navigator.clipboard.writeText(shared.url).then(() => {
      copied(true);
      say(word(lang, 'linkCopied'), false);
      if (done) clearTimeout(done);
      done = setTimeout(() => copied(false), DONE_MS);
    }, fail);
  });

  /** Over the button on a computer (the sheet of a phone ignores it). */
  const anchor = () => {
    const r = button.getBoundingClientRect();
    dialog.style.setProperty('--mph-share-right', `${Math.max(12, window.innerWidth - r.right)}px`);
    dialog.style.setProperty('--mph-share-bottom', `${window.innerHeight - r.top + 12}px`);
  };
  button.addEventListener('click', () => {
    if (dialog.open) return dialog.close();
    say('', false);
    anchor();
    dialog.showModal();
    scroller.update();
    copy.focus();
    button.setAttribute('aria-expanded', 'true');
    held(true);
  });
  close.addEventListener('click', () => dialog.close());
  // a click on the backdrop reaches the dialog itself: its content covers all of it
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
  // the book's keys (space, arrows, + −) stay out of the menu; Escape closes it
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    button.setAttribute('aria-expanded', 'false');
    held(false);
    button.focus();
  });
  const resized = () => {
    anchor();
    scroller.update();
  };
  window.addEventListener('resize', resized);

  return {
    button,
    dispose() {
      if (done) clearTimeout(done);
      window.removeEventListener('resize', resized);
      if (dialog.open) dialog.close();
      dialog.remove();
      button.remove();
    },
  };
}
