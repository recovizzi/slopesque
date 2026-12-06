// The gliding indicator (openspec add-draw-app, ui-library « Indicateur qui glisse »), inside the library only: the
// accent round under a group's pressed button (`aria-pressed="true"`; Segmented: its chosen option), shared by Toolbar (`glide`) and Segmented
// (`tone="glass"`). When the pressed button changes, the round glides from the old one to the new one: its edge ahead
// first, the other following with a slight overshoot (glide-motion.ts). Only `transform` (and its `opacity`, when no
// button is pressed) moves: three pieces — two round caps and the band between them — drawn as a pill. Under
// `prefers-reduced-motion`, it jumps. The group gets the class `has-glide` (glide.css: positioned, its buttons above
// the round, the pressed one in --accent-text) and renders <GlideMark> first; the hook measures after each render of
// the group and when its size changes, never during the render.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { GLIDE_MS, glideAt, glideFrames, pillTransforms, type Box } from './glide-motion';

const PRESSED = '[aria-pressed="true"]';

interface Glide {
  /** Where the round rests (null: hidden). */
  box: Box | null;
  /** The glide under way: where it left from, when. */
  from: Box | null;
  start: number;
  running: Animation[];
}

/** The pressed button's box in its group, in the group's own px (an ancestor's scale taken out). */
function measure(group: HTMLElement, item: HTMLElement): Box {
  const g = group.getBoundingClientRect(),
    r = item.getBoundingClientRect(),
    k = group.offsetWidth && g.width ? g.width / group.offsetWidth : 1;
  return {
    l: (r.left - g.left) / k - group.clientLeft,
    t: (r.top - g.top) / k - group.clientTop,
    w: r.width / k,
    h: r.height / k,
  };
}

const same = (a: Box, b: Box) =>
  Math.abs(a.l - b.l) < 0.5 && Math.abs(a.t - b.t) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;
const still = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Puts the round under the pressed button; `move`: glide there from where it is (else: jump). */
function place(mark: HTMLElement, s: Glide, move: boolean, pressed: string) {
  const group = mark.parentElement,
    item = group?.querySelector<HTMLElement>(pressed);
  if (!group || !item) {
    mark.style.opacity = '0';
    s.box = null;
    return;
  }
  const to = measure(group, item);
  if (s.box && same(s.box, to)) return;
  const now = performance.now(),
    from = s.box && s.from && now - s.start < GLIDE_MS ? glideAt(s.from, s.box, now - s.start) : s.box;
  for (const a of s.running) a.cancel();
  s.running = [];
  const size = Math.min(to.w, to.h),
    pieces = [...mark.children] as HTMLElement[];
  mark.style.setProperty('--glide-size', `${size}px`);
  pillTransforms(to, size).forEach((t, i) => pieces[i] && (pieces[i].style.transform = t));
  mark.style.opacity = '1';
  s.box = to;
  s.from = null;
  if (!move || !from || still() || typeof mark.animate !== 'function') return;
  const frames = glideFrames(from, to);
  s.running = pieces.map((p, i) => p.animate(frames[i]!, { duration: GLIDE_MS, easing: 'linear' }));
  s.from = from;
  s.start = now;
}

/** The ref of the group's <GlideMark> (`on`: the group glides; off, the round stays hidden); `pressed`: the selector
 *  of the item it lies under (Segmented: its chosen option, whatever role its options have). */
export function useGlide(on: boolean, pressed = PRESSED): RefObject<HTMLSpanElement | null> {
  const mark = useRef<HTMLSpanElement>(null),
    state = useRef<Glide>({ box: null, from: null, start: 0, running: [] });
  // after every render of the group: its pressed button may have changed
  useLayoutEffect(() => {
    if (mark.current && on) place(mark.current, state.current, true, pressed);
  });
  // its size changes (the panel, a font): the round follows at once
  useEffect(() => {
    const el = mark.current?.parentElement;
    if (!on || !el || typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(() => mark.current && place(mark.current, state.current, false, pressed));
    watch.observe(el);
    return () => watch.disconnect();
  }, [on, pressed]);
  return mark;
}

/** The round itself, the group's first child (its buttons are painted above it). */
export const GlideMark = ({ mark }: { mark: RefObject<HTMLSpanElement | null> }) => (
  <span ref={mark} className="glide" aria-hidden="true">
    <i className="glide-cap" />
    <i className="glide-cap" />
    <i className="glide-band" />
  </span>
);
