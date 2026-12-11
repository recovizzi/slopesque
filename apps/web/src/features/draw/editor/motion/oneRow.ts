// The banner on one row (spec « Évolution : le bandeau et les étapes », decisions 26, 36, 41): its content's width, never
// wrapped. It gives up, in this order, what does not fit in its place (a text's mode beside the steps, five steps, a
// panel shared with the chat): first its optional item, the step's name between Précédent and Suivant
// (`[data-optional]`, shown only while the row has `data-name="fits"`: motion.css), then its words — it goes compact
// as in a narrow panel (the ease by its curve, a text's mode in its « ▾ » menu, « + »), and back when there is room.
// The name is in the full row whether shown or not (out of the flow when hidden), so both widths are read from the row
// as it is: the observers set `data-name` on the row before it is painted, without a render, and render the compact
// row at once. The full width is measured while the row is full (the sum of its items, gaps and padding: its width on
// one row even when it wraps), for the content it showed (`key`: a change of content measures again); the room is its
// place's width.
import { useEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

const px = (v: string) => parseFloat(v) || 0;

/** The width of a flex row's items on one row: their widths, the gaps between them, its padding and borders. */
export function rowWidth(row: HTMLElement): number {
  const css = getComputedStyle(row);
  const items = [...row.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
  const sides = px(css.paddingLeft) + px(css.paddingRight) + px(css.borderLeftWidth) + px(css.borderRightWidth);
  const gaps = px(css.columnGap) * Math.max(0, items.length - 1);
  return items.reduce((w, item) => w + item.getBoundingClientRect().width, 0) + gaps + sides;
}

/** What the optional item adds to the row when shown: its width and its flex parent's gap. */
export function optionalWidth(item: HTMLElement | null): number {
  if (!item) return 0;
  const parent = item.parentElement;
  return item.getBoundingClientRect().width + (parent ? px(getComputedStyle(parent).columnGap) : 0);
}

/** The row's widths without and with its optional item, from its width as it is (`shown`: the item in its flow). */
export function rowWidths(width: number, optional: number, shown: boolean) {
  const plain = shown ? width - optional : width;
  return { plain, named: plain + optional };
}

/** What a full row keeps in its room: `named` everything, `plain` all but its optional item, `compact` neither. */
export type RowFit = 'named' | 'plain' | 'compact';

export function rowFit(room: number, plain: number, named: number): RowFit {
  if (named <= room + 0.5) return 'named';
  return plain <= room + 0.5 ? 'plain' : 'compact';
}

interface Fit {
  /** The place's width (null: not measured yet). */
  room: number | null;
  /** The full row's width without its optional item, and the content it was measured for. */
  need: number | null;
  key: string;
}

/** Whether a row too wide for its place: true once its full width without its optional item, measured for this
 *  content, exceeds the room. */
export function tooWide(fit: Fit, key: string): boolean {
  return (
    fit.key === key && fit.room !== null && fit.need !== null && rowFit(fit.room, fit.need, fit.need) === 'compact'
  );
}

/** Watches the place and the row: `tight` when the full row (`data-full` on it, `data-key` its content) does not fit
 *  even without its optional item; `data-name="fits"` on the row while it fits with it. */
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
      const shown = r.dataset.name === 'fits';
      const { plain, named } = rowWidths(rowWidth(r), optionalWidth(r.querySelector('[data-optional]')), shown);
      const fits = full && rowFit(room, plain, named) === 'named';
      if (fits && !shown) r.dataset.name = 'fits';
      if (!fits && shown) delete r.dataset.name;
      // rendered at once, before the row is painted: a row too wide never shows on two rows
      flushSync(() =>
        setFit(f => {
          const need = full ? plain : f.need;
          const k = full ? content : f.key;
          return f.room === room && f.need === need && f.key === k ? f : { room, need, key: k };
        }),
      );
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
