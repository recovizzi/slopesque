// A frame's thumbnail for the strip (add-draw-app 4.6, 4.7): its image URL, or null while it is first rendered; it
// is made again when what the frame shows changes (anim/thumbs.ts), the last one shown meanwhile.
import { useEffect, useSyncExternalStore } from 'react';
import type { Id } from '@slopesque/draw';
import { useEditor } from '../store/context';
import { levelDoc } from '../store/levels';

const none = () => () => {};

export function useFrameThumb(frame: Id): string | null {
  const thumbs = useEditor(s => s.thumbs);
  const doc = useEditor(s => levelDoc(s));
  useEffect(() => {
    if (doc.timeline) thumbs?.want(frame);
  }, [thumbs, frame, doc]);
  return useSyncExternalStore(thumbs ? l => thumbs.subscribe(l) : none, () => thumbs?.url(frame) ?? null);
}
