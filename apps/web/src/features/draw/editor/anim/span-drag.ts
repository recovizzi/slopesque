// The handles of a layer's span bar (anim/SpanBar.tsx): the span is set from frame index `a` to `b` (the model's
// `setSpan`, always one run of frames: never a discontinuous selection), as one step of the history for a whole drag
// (one gesture key per layer) and one per key press (← / → move the focused end by a frame; the editor's own arrows,
// which move the layers, stand aside). Pure of markup: the bar gives it its element and its numbers and spreads the
// props of each end onto its handle.
import { frameRange, framesOf, setSpan, type Id } from '@slopesque/draw';
import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { EditorStore } from '../store/store';
import { levelDoc } from '../store/levels';

export type SpanEnd = 'from' | 'to';

/** The span from frame index `a` to `b` (their order and the strip's ends do not matter), as the model's `setSpan`. */
function setTo(store: EditorStore, layer: Id, a: number, b: number, gesture: boolean) {
  const st = store.getState();
  const d = levelDoc(st);
  const fs = framesOf(d);
  const lo = Math.max(0, Math.min(a, b));
  const hi = Math.min(fs.length - 1, Math.max(a, b));
  st.apply(setSpan(d, layer, frameRange(d, fs[lo].id, fs[hi].id)), {
    on: 'level',
    gesture: gesture ? `span:${layer}` : undefined,
  });
}

/** The pointer and key props of a span's two ends, for a layer whose span runs from index `from` to `to` of `n` frames
 *  on a bar of the given element. */
export function useSpanEnds(
  store: EditorStore,
  layer: Id,
  bar: RefObject<HTMLElement | null>,
  n: number,
  { from, to }: { from: number; to: number },
) {
  const held = useRef<SpanEnd | null>(null);
  const indexAt = (x: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || n < 2) return 0;
    return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * (n - 1));
  };
  const drop = () => {
    if (held.current) store.getState().endGesture();
    held.current = null;
  };
  return (end: SpanEnd) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      held.current = end;
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      if (held.current !== end) return;
      const i = indexAt(e.clientX);
      if (end === 'from') setTo(store, layer, i, to, true);
      else setTo(store, layer, from, i, true);
    },
    onPointerUp: drop,
    onPointerCancel: drop,
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (!dir) return;
      e.preventDefault();
      if (end === 'from') setTo(store, layer, Math.min(from + dir, to), to, false);
      else setTo(store, layer, from, Math.max(to + dir, from), false);
    },
  });
}
