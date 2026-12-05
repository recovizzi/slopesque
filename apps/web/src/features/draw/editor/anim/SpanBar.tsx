// A layer's span under its name (spec draw-app « Animation : plages et mixage dans les images »; the mockup's `gif`
// scene): in an animated project, each non-animated layer's row shows the timeline as a bar, filled where the layer
// is visible (all of it without a span); its two ends are dragged (or moved by ← / → once focused) to set the span —
// one step per drag (the model's `setSpan`). A span left with no frame (its frames all deleted) is flagged.
import { frameRange, framesOf, setSpan, spanIndices, type Layer } from '@slopesque/draw';
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Pressable, cls, cssVars } from '../../../../design';
import { useDoc, useEditorStore } from '../store/context';

/** The row shows a span bar: an animated project, a layer that is not an animated one. */
export const hasSpanBar = (doc: { timeline: unknown }, layer: Layer) =>
  doc.timeline !== null && layer.kind !== 'frames';

export function SpanBar({ layer }: { layer: Layer }) {
  const store = useEditorStore();
  const doc = useDoc();
  const bar = useRef<HTMLSpanElement>(null);
  const held = useRef<'from' | 'to' | null>(null);
  if (!hasSpanBar(doc, layer)) return null;
  const frames = framesOf(doc);
  const n = frames.length;
  const s = spanIndices(doc, layer);
  if (s === 'none')
    return (
      <span className="draw-span is-empty" role="note">
        Aucune image
      </span>
    );
  const { from, to } = s === 'all' ? { from: 0, to: n - 1 } : s;

  /** The span from frame index `a` to `b` (as one gesture while dragged). */
  const setTo = (a: number, b: number, gesture: boolean) => {
    const st = store.getState();
    const d = st.history.present.doc;
    const fs = framesOf(d);
    const lo = Math.max(0, Math.min(a, b));
    const hi = Math.min(fs.length - 1, Math.max(a, b));
    st.apply(setSpan(d, layer.id, frameRange(d, fs[lo].id, fs[hi].id)), gesture ? { gesture: `span:${layer.id}` } : {});
  };
  const indexAt = (x: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || n < 2) return 0;
    return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * (n - 1));
  };
  const grab = (end: 'from' | 'to') => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    held.current = end;
  };
  const drag = (e: PointerEvent<HTMLButtonElement>) => {
    const end = held.current;
    if (!end) return;
    const i = indexAt(e.clientX);
    if (end === 'from') setTo(i, to, true);
    else setTo(from, i, true);
  };
  const drop = () => {
    if (held.current) store.getState().endGesture();
    held.current = null;
  };
  const step = (end: 'from' | 'to') => (e: KeyboardEvent<HTMLButtonElement>) => {
    const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!dir) return;
    e.preventDefault(); // the editor's arrows (moving the layers) stand aside
    if (end === 'from') setTo(Math.min(from + dir, to), to, false);
    else setTo(from, Math.max(to + dir, from), false);
  };
  const end = (which: 'from' | 'to', at: number) => (
    <Pressable
      className="draw-span-end"
      aria-label={`${which === 'from' ? 'Première' : 'Dernière'} image du calque : ${at + 1}`}
      onPointerDown={grab(which)}
      onPointerMove={drag}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={step(which)}
    />
  );
  return (
    <span
      ref={bar}
      className={cls('draw-span', s === 'all' && 'is-all')}
      style={cssVars({ from: n > 1 ? from / (n - 1) : 0, to: n > 1 ? to / (n - 1) : 1 })}
    >
      <span className="draw-span-fill">
        {end('from', from)}
        {end('to', to)}
      </span>
    </span>
  );
}
