// The room an AppFrame really has, in the templates its content is given: by width `wide` (900 px and more: the
// studio's three columns), `normal` (600 to 900), `narrow` (under 600, down to the panel's 360); and `low` under 460 px
// high. Pure rules (`frameLayout`, tested) and the hook that follows an element's size (`useFrameLayout`).
import { useEffect, useState, type RefObject } from 'react';

export type FrameWidth = 'wide' | 'normal' | 'narrow';
export interface FrameLayout {
  width: FrameWidth;
  /** Lower than `LOW_HEIGHT`: the content folds what it can (a strip of pages into « 3 / 14 »). */
  low: boolean;
}

export const WIDE_FROM = 900;
export const NORMAL_FROM = 600;
export const LOW_HEIGHT = 460;

/** The width tiers, narrowest first: a tier is « at least » another by its rank. */
export const WIDTHS: readonly FrameWidth[] = ['narrow', 'normal', 'wide'];

export function frameLayout(width: number, height: number): FrameLayout {
  return {
    width: width >= WIDE_FROM ? 'wide' : width >= NORMAL_FROM ? 'normal' : 'narrow',
    low: height < LOW_HEIGHT,
  };
}

const same = (a: FrameLayout, b: FrameLayout) => a.width === b.width && a.low === b.low;

/** The layout of the element's real size, followed as it changes (`forced`: given by the owner, nothing measured). */
export function useFrameLayout(ref: RefObject<HTMLElement | null>, forced?: FrameLayout): FrameLayout {
  const [measured, setMeasured] = useState<FrameLayout>({ width: 'normal', low: false });
  useEffect(() => {
    const el = ref.current;
    if (!el || forced || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(() => {
      const next = frameLayout(el.clientWidth, el.clientHeight);
      setMeasured(was => (same(was, next) ? was : next));
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref, forced]);
  return forced ?? measured;
}
