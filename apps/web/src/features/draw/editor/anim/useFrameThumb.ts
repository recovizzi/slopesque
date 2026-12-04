// A frame's thumbnail on the strip (design.md § 9, « En mémoire »): an image URL, or null while it renders.
// Stub of the strip's work package: the frames' cache and its thumbnails are written by the frames' work package
// (same path, same signature), which replaces this file.
import type { Id } from '@slopesque/draw';

export function useFrameThumb(frame: Id): string | null {
  void frame;
  return null;
}
