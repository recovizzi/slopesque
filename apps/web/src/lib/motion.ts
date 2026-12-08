// « Reduce motion » (the user's system setting), read in one place: an animation that moves things asks here, and
// does without when it answers true. For a piece that must follow the setting as it changes: `useMedia` (design/).
const REDUCE = '(prefers-reduced-motion: reduce)';

/** Whether the user asked for less motion now; false where matchMedia is missing (a test without its stub). */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia(REDUCE).matches;
