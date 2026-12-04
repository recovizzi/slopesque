// The app's table without a view (openspec: add-decks-app, « Le tapis de l'application »): the places of a tidy table,
// a card thrown (it slides on, slows down, bounces off the rim, lands at an angle near its lean), a card moved by the
// keyboard.

/** A card on the table: its place, its angle, its height in the pile. */
export interface Pos {
  x: number;
  y: number;
  r: number;
  z: number;
}
const GAP = 18,
  PAD = 16;

/** The places of a tidy table: rows centred, a slight natural angle each (free) or straight (`slots`: a set's 22
 *  cards in their order). `tagH`: the label under each card. */
export function layout(n: number, width: number, w: number, h: number, slots: boolean, tagH: number, height = 0) {
  const gap = slots ? 10 : GAP + 10,
    cols = Math.max(1, Math.floor((width - 2 * PAD + gap) / (w + gap))),
    rowW = Math.min(n, cols) * (w + gap) - gap,
    x0 = Math.max(PAD, (width - rowW) / 2),
    step = h + tagH + (slots ? 10 : 22),
    rows = Math.ceil(n / cols),
    y0 = slots ? PAD + 10 : Math.max(PAD, (height - rows * step) / 2.4);
  return Array.from({ length: n }, (_, i) => ({
    x: x0 + (i % cols) * (w + gap),
    y: y0 + Math.floor(i / cols) * step,
    r: slots ? 0 : ((i * 37) % 9) - 4,
    z: i + 1,
  }));
}
/** The height a set's table needs (it scrolls). */
export const slotsHeight = (n: number, width: number, w: number, h: number) =>
  (layout(n, width, w, h, true, 0).at(-1)?.y ?? 0) + h + PAD + 10;

/** One frame of a card thrown with speed (sx, sy) inside (6 … maxX, 6 … maxY): the next speed, or null when it has
 *  stopped. Friction ×0.9 a frame, a bounce off the rim ×0.55, the angle eased toward `rest`. */
export function slide(p: Pos, s: { x: number; y: number }, max: { x: number; y: number }, rest: number) {
  p.x += s.x;
  p.y += s.y;
  let sx = s.x * 0.9,
    sy = s.y * 0.9;
  if (p.x < 6 || p.x > max.x) {
    p.x = Math.max(6, Math.min(max.x, p.x));
    sx = -sx * 0.55;
  }
  if (p.y < 6 || p.y > max.y) {
    p.y = Math.max(6, Math.min(max.y, p.y));
    sy = -sy * 0.55;
  }
  p.r += (rest - p.r) * 0.2;
  return Math.hypot(sx, sy) > 0.15 || Math.abs(rest - p.r) > 0.1 ? { x: sx, y: sy } : null;
}

/** The arrows' moves: 16 px, 48 with Maj. */
export function arrow(key: string, shift: boolean): [number, number] | null {
  const d = shift ? 48 : 16;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-d, 0],
    ArrowRight: [d, 0],
    ArrowUp: [0, -d],
    ArrowDown: [0, d],
  };
  return moves[key] ?? null;
}
