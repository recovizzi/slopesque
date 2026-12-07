// The tomato thrown at a player's photo: it bursts and leaves a stain that runs.
import { C } from './palette';
import { make, rand, span, svg, wait, type FxLayer, type Who } from './layer';
import { arrive, debris, glyph, play, shake } from './strike';

/** A tomato's stain: an uneven blob, its lighter heart, seeds and drops around (seeded at random each time). */
function stainSvg(id: string) {
  const n = 12,
    pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2,
        r = i % 2 ? rand(30, 37) : rand(38, 47);
      return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
    });
  const d = pts
    .map((p, i) => {
      const q = pts[(i + 1) % n]!,
        m = [(p[0]! + q[0]!) / 2, (p[1]! + q[1]!) / 2];
      return `${i ? '' : `M${(pts[n - 1]![0]! + p[0]!) / 2},${(pts[n - 1]![1]! + p[1]!) / 2}`} Q${p[0]},${p[1]} ${m[0]},${m[1]}`;
    })
    .join(' ');
  const drops = Array.from({ length: 9 }, () => {
    const a = rand(0, Math.PI * 2),
      r = rand(46, 58);
    return svg('circle', { cx: 50 + Math.cos(a) * r, cy: 50 + Math.sin(a) * r, r: rand(1.6, 4.2), fill: C.seedRed });
  });
  const seeds = Array.from({ length: 7 }, () =>
    svg('ellipse', {
      cx: rand(36, 64),
      cy: rand(36, 64),
      rx: 2.2,
      ry: 1.3,
      transform: `rotate(${rand(0, 180)})`,
      fill: C.seedShine,
      opacity: 0.85,
    }),
  );
  const stop = (offset: number, color: string) => svg('stop', { offset, 'stop-color': color });
  const heart = svg(
    'radialGradient',
    { id, cx: 0.42, cy: 0.38, r: 0.7 },
    stop(0, C.heartLight),
    stop(0.55, C.heartMid),
    stop(1, C.heartDark),
  );
  return svg(
    'svg',
    { viewBox: '-10 -10 120 120' },
    svg('defs', {}, heart),
    ...drops,
    svg('path', { d: `${d} Z`, fill: `url(#${id})` }),
    svg('ellipse', { cx: 42, cy: 38, rx: 11, ry: 6, fill: C.heartShine, opacity: 0.55 }),
    ...seeds,
  );
}

export async function tomato(layer: FxLayer, w: Who) {
  const s = layer.spot(w),
    S = s.size,
    P = s.seat ? Math.max(S * 2.2, 40) : S; // the props: at a table, big enough to be seen
  await arrive(s);
  const t = glyph(s.box, '🍅', P * 0.7, 'tomato');
  const p0 = [P * 2.1, P * 1.6],
    c = [P * 1.25, -P * 1.5],
    p1 = [0, -P * 0.04];
  const at = (u: number) => [
    (1 - u) ** 2 * p0[0]! + 2 * (1 - u) * u * c[0]! + u * u * p1[0]!,
    (1 - u) ** 2 * p0[1]! + 2 * (1 - u) * u * c[1]! + u * u * p1[1]!,
  ];
  await play(
    t,
    Array.from({ length: 13 }, (_, i) => {
      const u = i / 12,
        [x, y] = at(u);
      return {
        transform: `translate(${x}px, ${y}px) rotate(${u * 620}deg) scale(${0.55 + u * 0.5})`,
        opacity: i ? 1 : 0,
      };
    }),
    { duration: 640, easing: 'cubic-bezier(.35,.1,.65,.95)' },
  );
  void play(
    t,
    [
      { transform: `translate(0, ${-P * 0.04}px) scale(1.05)` },
      { transform: `translate(0, 0) scale(1.7, .35)`, opacity: 0 },
    ],
    { duration: 120, easing: 'ease-out' },
  );
  const stain = make('fx-stain', stainSvg(`tg${Math.random().toString(36).slice(2, 8)}`), s.box);
  stain.style.setProperty('--r', `${rand(-40, 40)}deg`);
  const D = s.seat ? P * 0.62 : S; // the stain's size (a table's photo is small: the stain overflows it a little)
  Object.assign(stain.style, { width: `${D * 1.15}px`, height: `${D * 1.15}px` });
  void play(
    stain,
    [
      { transform: 'translate(-50%, -50%) rotate(var(--r)) scale(.15)' },
      { transform: 'translate(-50%, -50%) rotate(var(--r)) scale(1.14)', offset: 0.6 },
      { transform: 'translate(-50%, -50%) rotate(var(--r)) scale(1)' },
    ],
    { duration: 230, easing: 'cubic-bezier(.2,.9,.3,1.3)' },
  );
  const drop = () => {
    const d = span('fx-drop');
    d.style.setProperty('--d', `${rand(0.05, 0.11) * S}px`);
    return d;
  };
  debris(s, { at: [0, 0], count: 12, bit: drop, dist: P * 1.05, ms: 560, up: P * 0.25 });
  void shake(s, P * 0.035, 200);
  void play(
    s.face,
    [{ transform: 'scale(1)' }, { transform: 'scale(1.06, .9)', offset: 0.35 }, { transform: 'scale(1)' }],
    { duration: 300, easing: 'ease-out', fill: 'none' },
  );
  for (const [x, len, delay] of [
    [-0.18, 0.42, 120],
    [0.12, 0.6, 0],
    [0.3, 0.32, 260],
  ] as const) {
    // it runs
    const drip = make('fx-drip', '', s.box);
    Object.assign(drip.style, {
      left: `calc(50% + ${x * D}px)`,
      top: `calc(50% + ${D * 0.22}px)`,
      width: `${Math.max(2, D * 0.075)}px`,
      height: `${D * len}px`,
    });
    void play(drip, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
      duration: 1300,
      delay,
      easing: 'cubic-bezier(.5,0,.8,.6)',
    });
  }
  await wait(1500);
  await play(s.box, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-in' });
  s.done();
}
