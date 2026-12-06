// The banner on one row (spec « Évolution : le bandeau et les étapes », decision 26): its content's width, never wrapped
// at a normal size — when its words do not fit in its place (a text's mode beside the steps in a panel shared with the
// chat), it goes compact as in a narrow panel (the ease by its curve, « Texte ▾ », « + »), and back when there is room.
// Its full width is measured while it is full (the sum of its items, gaps and padding: its width on one row even when it
// wraps), for the content it showed (`key`: a change of content measures again); the room is its place's width.
import { useEffect, useState, type RefObject } from 'react';

/** The width of a flex row's items on one row: their widths, the gaps between them, its padding and borders. */
export function rowWidth(row: HTMLElement): number {
  const css = getComputedStyle(row);
  const items = [...row.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
  const px = (v: string) => parseFloat(v) || 0;
  const sides = px(css.paddingLeft) + px(css.paddingRight) + px(css.borderLeftWidth) + px(css.borderRightWidth);
  const gaps = px(css.columnGap) * Math.max(0, items.length - 1);
  return items.reduce((w, item) => w + item.getBoundingClientRect().width, 0) + gaps + sides;
}

interface Fit {
  /** The place's width (null: not measured yet). */
  room: number | null;
  /** The full row's width, and the content it was measured for. */
  need: number | null;
  key: string;
}

/** Whether a row too wide for its place: true once its full width, measured for this content, exceeds the room. */
export function tooWide(fit: Fit, key: string): boolean {
  return fit.key === key && fit.room !== null && fit.need !== null && fit.need > fit.room + 0.5;
}

/** Watches the place and the row: `tight` when the full row (`data-full` on it, `data-key` its content) does not fit. */
export function useTooWide(place: RefObject<HTMLElement | null>, row: RefObject<HTMLElement | null>, key: string) {
  const [fit, setFit] = useState<Fit>({ room: null, need: null, key: '' });
  useEffect(() => {
    const p = place.current;
    const r = row.current;
    if (!p || !r || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const room = p.getBoundingClientRect().width;
      const full = r.dataset.full === 'true';
      const content = r.dataset.key ?? '';
      setFit(f => {
        const need = full ? rowWidth(r) : f.need;
        const k = full ? content : f.key;
        return f.room === room && f.need === need && f.key === k ? f : { room, need, key: k };
      });
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(p);
    sizes.observe(r);
    const words = new MutationObserver(measure);
    words.observe(r, { subtree: true, childList: true, characterData: true, attributes: true });
    return () => {
      sizes.disconnect();
      words.disconnect();
    };
  }, [place, row]);
  return tooWide(fit, key);
}
