// The automatic fitting of a book's text (openspec: add-book-app, F-077, T-157): the largest scale, in hundredths, at
// which the text holds in a height — found by halving on `--book-scale`, the property every size of the text
// multiplies (view/book-look.ts), measured in the page's own layout (a zoom on the box left out). The same measure in
// the writing box (DocBox, live) and wherever the picture of the text is made: the result is kept in the layer
// (`fit.scale`), so every rendering reads the same scale. DOM only, no React.

/** The smallest scale tried: under it, the text no longer gets smaller (it overflows). */
export const MIN_SCALE = 0.05;
const STEPS = 100;
/** A rounding of the layout, never an overflow. */
const SLACK = 0.5;

/** The largest scale (0.05 to 1, by hundredths) at which `el`'s content holds in `h` px; 1 when it holds as it is.
 *  `el`'s own `--book-scale` is put back as it was. */
export function fitScale(el: HTMLElement, h: number): number {
  const before = el.style.getPropertyValue('--book-scale');
  const r = el.getBoundingClientRect();
  // the page's zoom on the box (a CSS transform): the layout's height is the drawn one divided by it
  const zoom = el.offsetWidth > 0 && r.width > 0 ? r.width / el.offsetWidth : 1;
  const holds = (k: number) => {
    el.style.setProperty('--book-scale', String(k / STEPS));
    return el.getBoundingClientRect().height / zoom <= h + SLACK;
  };
  let found = STEPS;
  if (!holds(STEPS)) {
    let lo = Math.round(MIN_SCALE * STEPS),
      hi = STEPS;
    if (holds(lo))
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (holds(mid)) lo = mid;
        else hi = mid;
      }
    found = lo;
  }
  if (before) el.style.setProperty('--book-scale', before);
  else el.style.removeProperty('--book-scale');
  return found / STEPS;
}
