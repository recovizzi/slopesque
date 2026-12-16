// The flipper's settings from the render preset and the book (a board overhangs the page).
import type { RenderPreset } from '@slopesque/book';
import { leafSize, type BookDims } from '../book/layout.js';
import type { FlipSettings } from './flipper.js';

/** The flipper's settings from the preset (« reduce motion »: a short turn, no arc). */
export function flipSettings(d: BookDims, curl: RenderPreset['curl'], reduced: boolean): FlipSettings {
  return {
    leaves: d.leaves,
    size: leaf => leafSize(d, leaf),
    autoFlipMs: reduced ? Math.min(300, curl.autoFlipMs) : curl.autoFlipMs,
    stiffness: curl.spring.stiffness,
    damping: curl.spring.damping,
    completeThreshold: curl.completeThreshold,
    flickVelocity: curl.flickVelocity,
    maxConcurrent: curl.maxConcurrent,
    autoGrab: curl.autoGrab,
    hoverPeelRatio: curl.hoverPeelRatio,
    hoverMs: curl.hoverMs,
    followMs: curl.followMs,
    arc: reduced ? 0 : 0.08,
  };
}
