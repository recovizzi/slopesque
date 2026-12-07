// The effects on a player's photo: hit (a fist knocks it out), tomato (thrown in an arc, it bursts and leaves a stain
// that runs), hammer (it falls on the photo and flattens it, which springs back). Big in the middle of the area, or small
// on the player's place at a card table, following it. Everything in proportion to the photo's size (S).
import { C } from './palette';
import { make, rand, svg, type FxLayer } from './layer';

type Spot = ReturnType<FxLayer['spot']>;
export const play = (el: Element, frames: Keyframe[], o: KeyframeAnimationOptions) =>
  el.animate(frames, { fill: 'forwards', ...o }).finished.catch(() => undefined);
export const glyph = (box: HTMLElement, text: string, size: number, cls = '') => {
  const g = make(`fx-glyph ${cls}`, text, box);
  g.style.fontSize = `${size}px`;
  return g;
};

/** In the middle: the photo arrives (in a card game's place it is already there). */
export async function arrive(s: Spot) {
  if (s.seat) return;
  await play(
    s.face,
    [
      { transform: 'scale(0) rotate(-12deg)', opacity: 0 },
      { transform: 'scale(1.12) rotate(3deg)', opacity: 1, offset: 0.65 },
      { transform: 'scale(1)', opacity: 1 },
    ],
    { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1.2)' },
  );
}
/** The box shakes: an impact. */
export const shake = (s: Spot, amp: number, ms = 260) =>
  play(
    s.box,
    Array.from({ length: 7 }, (_, i) => ({
      transform: i === 6 ? 'none' : `translate(${rand(-amp, amp)}px, ${rand(-amp, amp)}px)`,
    })),
    { duration: ms, easing: 'linear', fill: 'none' },
  );
/** Comic spikes where it hits. */
export function spikes(s: Spot, x: number, y: number, size: number, color = C.gold) {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2,
      r = i % 2 ? 0.42 : 1;
    return `${50 + Math.cos(a) * 50 * r},${50 + Math.sin(a) * 50 * r}`;
  }).join(' ');
  const star = svg('polygon', {
    points: pts,
    fill: color,
    stroke: C.starEdge,
    'stroke-width': 3,
    'stroke-linejoin': 'round',
  });
  const el = make('fx-spikes', svg('svg', { viewBox: '0 0 100 100' }, star), s.box);
  Object.assign(el.style, {
    width: `${size}px`,
    height: `${size}px`,
    left: `calc(50% + ${x - size / 2}px)`,
    top: `calc(50% + ${y - size / 2}px)`,
  });
  void play(
    el,
    [
      { transform: 'scale(.2) rotate(0deg)', opacity: 1 },
      { transform: 'scale(1.15) rotate(25deg)', opacity: 1, offset: 0.4 },
      { transform: 'scale(1.3) rotate(35deg)', opacity: 0 },
    ],
    { duration: 420, easing: 'ease-out' },
  ).then(() => el.remove());
}
/** Little things thrown out of a point (stars, drops, dust). */
export function debris(
  s: Spot,
  o: {
    /** Where they leave from, from the middle of the box. */
    at: [number, number];
    count: number;
    /** A new bit each time. */
    bit: () => Node;
    /** How far they go, and for how long (ms). */
    dist: number;
    ms: number;
    /** Added to their vertical travel (a fall: positive), their scale at the end, the angles they leave in. */
    up?: number;
    grow?: number;
    spread?: [number, number];
  },
) {
  const [x, y] = o.at;
  const [a0, a1] = o.spread ?? [0, Math.PI * 2];
  for (let i = 0; i < o.count; i++) {
    const a = a0 + ((a1 - a0) * (i + Math.random() * 0.8)) / o.count,
      d = o.dist * rand(0.6, 1.1);
    const el = make('fx-bit', o.bit(), s.box);
    Object.assign(el.style, { left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` });
    void play(
      el,
      [
        { transform: 'translate(-50%, -50%) scale(.6)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + (o.up ?? 0)}px)) scale(${o.grow ?? 1})`,
          opacity: 0,
        },
      ],
      { duration: o.ms * rand(0.8, 1.15), easing: 'cubic-bezier(.15,.7,.35,1)' },
    ).then(() => el.remove());
  }
}
