// The hammer that falls on a player's photo and flattens it; the photo springs back.
import { C } from './palette';
import { make, span, svg, wait, type FxLayer, type Who } from './layer';
import { arrive, debris, glyph, play, shake, spikes } from './strike';

/** The hammer: a wooden handle, its grip, a steel head. */
function hammerSvg() {
  const stop = (offset: number, color: string) => svg('stop', { offset, 'stop-color': color });
  return svg(
    'svg',
    { viewBox: '0 0 100 140' },
    svg(
      'defs',
      {},
      svg(
        'linearGradient',
        { id: 'fxw', x1: 0, x2: 1 },
        stop(0, C.woodDark),
        stop(0.5, C.woodLight),
        stop(1, C.woodEdge),
      ),
      svg(
        'linearGradient',
        { id: 'fxs', x1: 0, y1: 0, x2: 0, y2: 1 },
        stop(0, C.steelLight),
        stop(0.45, C.steelMid),
        stop(1, C.steelDark),
      ),
    ),
    svg('rect', {
      x: 43,
      y: 38,
      width: 14,
      height: 100,
      rx: 6,
      fill: 'url(#fxw)',
      stroke: C.handleEdge,
      'stroke-width': 2,
    }),
    svg('rect', { x: 41, y: 112, width: 18, height: 26, rx: 6, fill: C.handleEnd }),
    svg('rect', {
      x: 8,
      y: 6,
      width: 84,
      height: 38,
      rx: 8,
      fill: 'url(#fxs)',
      stroke: C.steelEdge,
      'stroke-width': 3,
    }),
    svg('rect', { x: 8, y: 6, width: 14, height: 38, rx: 6, fill: C.steelShine, opacity: 0.6 }),
    svg('rect', { x: 40, y: 6, width: 20, height: 38, fill: C.steelEdge, opacity: 0.25 }),
  );
}

export async function hammer(layer: FxLayer, w: Who) {
  const s = layer.spot(w),
    S = s.size,
    P = s.seat ? Math.max(S * 2.2, 40) : S; // the props: at a table, big enough to be seen
  await arrive(s);
  // the handle's end (its pivot) stands right of the photo; at its strike the head falls on the photo's top
  const px = P * 0.95,
    py = P * 0.25,
    L = Math.hypot(px, py + S * 0.5) / 0.814,
    W = (L * 100) / 140; // the head's centre is 81 % up the handle
  const h = make('fx-hammer', hammerSvg(), s.box);
  Object.assign(h.style, {
    width: `${W}px`,
    height: `${L}px`,
    left: `calc(50% + ${px - W / 2}px)`,
    top: `calc(50% + ${py - L}px)`,
  });
  const hit = `rotate(${Math.atan2(-px, py + S * 0.5) * (180 / Math.PI)}deg)`;
  await play(
    h,
    [
      { transform: `translateY(${-P * 0.4}px) rotate(8deg)`, opacity: 0 },
      { transform: 'rotate(4deg)', opacity: 1, offset: 0.35 },
      { transform: 'rotate(20deg)', opacity: 1 },
    ],
    { duration: 520, easing: 'cubic-bezier(.25,.7,.35,1)' },
  ); // it rises, winds up
  await play(h, [{ transform: 'rotate(20deg)' }, { transform: hit }], {
    duration: 140,
    easing: 'cubic-bezier(.7,0,1,.6)',
  }); // and falls
  void play(s.face, [{ transform: 'none' }, { transform: 'scale(1.42, .26)' }], { duration: 90, easing: 'ease-out' }); // flattened
  void shake(s, P * 0.07, 280);
  spikes(s, 0, -P * 0.12, P * 0.75, C.cream);
  for (const side of [-1, 1]) {
    const spread: [number, number] = side < 0 ? [2.6, 3.9] : [-0.75, 0.55];
    debris(s, {
      at: [side * P * 0.55, P * 0.42],
      count: 4,
      bit: () => span('fx-dust'),
      dist: P * 0.5,
      ms: 600,
      spread,
      grow: 1.8,
      up: -P * 0.1,
    });
  }
  void play(
    h,
    [
      { transform: hit, opacity: 1 },
      { transform: `${hit} rotate(14deg)`, opacity: 1, offset: 0.45 },
      { transform: `${hit} rotate(10deg) translateY(${-P * 0.2}px)`, opacity: 0 },
    ],
    { duration: 520, easing: 'ease-out' },
  );
  const dizzy = glyph(s.box, '💫', P * 0.4, 'dizzy');
  void play(
    dizzy,
    [
      { transform: `translate(0, ${-P * 0.05}px) rotate(0) scale(.4)`, opacity: 0 },
      { transform: `translate(0, ${-P * 0.3}px) rotate(200deg) scale(1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(0, ${-P * 0.32}px) rotate(560deg) scale(1)`, opacity: 1, offset: 0.8 },
      { transform: `translate(0, ${-P * 0.4}px) rotate(700deg) scale(.6)`, opacity: 0 },
    ],
    { duration: 1100, delay: 120 },
  );
  await play(
    s.face,
    [
      { transform: 'scale(1.42, .26)' },
      { transform: 'scale(1.38, .3)', offset: 0.25 },
      { transform: 'scale(1.42, .26)', offset: 0.5 },
      { transform: 'scale(1.42, .26)' },
    ],
    { duration: 800 },
  );
  await play(
    s.face,
    [
      { transform: 'scale(1.42, .26)' },
      { transform: 'scale(.82, 1.24)', offset: 0.35 },
      { transform: 'scale(1.08, .93)', offset: 0.62 },
      { transform: 'scale(.98, 1.02)', offset: 0.82 },
      { transform: 'scale(1)' },
    ],
    { duration: 560, easing: 'ease-out' },
  ); // it springs back
  await wait(250);
  if (!s.seat) await play(s.box, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
  s.done();
}
