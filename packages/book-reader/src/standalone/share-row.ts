// The share menu's row of marks, scrolled sideways (share.ts): it follows the focus (Tab), a mouse wheel turns it,
// and it says which of its ends hide more marks (`data-more`: `start`, `end`, both or none) — the sheet fades those
// ends, and on a computer shows an arrow there that scrolls it (a mouse has no swipe; the keyboard has Tab, so the
// arrows stay out of its way).
import { mark } from './share-icons.js';

export interface Row {
  /** Says its ends again (after the menu opens: its width is known only then). */
  update(): void;
}

/** One step of an arrow: most of the row's visible width. */
const STEP = 0.75;

function arrow(side: 'start' | 'end', go: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'mph-share-arrow';
  b.dataset.side = side;
  b.tabIndex = -1;
  b.setAttribute('aria-hidden', 'true');
  b.append(mark(side === 'start' ? 'back' : 'forward', 16));
  b.addEventListener('click', go);
  return b;
}

/** Makes `list`, inside `frame`, a row scrolled sideways. */
export function scrollRow(frame: HTMLElement, list: HTMLElement, reduced: boolean): Row {
  const behavior = reduced ? 'auto' : 'smooth';
  const update = () => {
    const max = list.scrollWidth - list.clientWidth;
    const more = [list.scrollLeft > 1 ? 'start' : '', list.scrollLeft < max - 1 ? 'end' : ''].filter(Boolean);
    frame.dataset.more = more.join(' ');
  };
  const by = (dir: 1 | -1) => () => list.scrollBy({ left: dir * list.clientWidth * STEP, behavior });
  frame.append(arrow('start', by(-1)), arrow('end', by(1)));
  list.addEventListener('scroll', update, { passive: true });
  list.addEventListener('focusin', e => {
    if (e.target instanceof HTMLElement) e.target.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior });
  });
  list.addEventListener(
    'wheel',
    e => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || list.scrollWidth <= list.clientWidth) return;
      e.preventDefault();
      list.scrollLeft += e.deltaY;
    },
    { passive: false },
  );
  return { update };
}
