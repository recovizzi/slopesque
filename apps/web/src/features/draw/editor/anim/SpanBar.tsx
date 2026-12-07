// A layer's span under its name (spec draw-app « Animation : plages et mixage dans les images »; the mockup's `gif`
// scene): in an animated project, each non-animated layer's row shows the timeline as a bar, filled where the layer
// is visible (all of it without a span); its two ends (anim/span-drag.ts) are dragged (or moved by ← / → once focused) to set the span — one step per
// drag (the model's `setSpan`). The bar is a row of small parts (the ends: `handle`; an evolving layer's ◆:
// motion/StepMarks.tsx; a composition's notches, hatched end and note: levels/CompRow.tsx) so that more can sit on it. A span left with no frame (its frames all deleted) is flagged.
import { framesOf, spanIndices, type Layer } from '@slopesque/draw';
import { useRef } from 'react';
import { Pressable, cls, cssVars } from '../../../../design';
import { useLevelDoc, useEditorStore } from '../store/context';
import { StepMarks } from '../motion/StepMarks';
import { useSpanEnds, type SpanEnd } from './span-drag';
import { CompMarks } from '../levels/CompRow';

/** The row shows a span bar: an animated project, a layer that is not an animated one. */
export const hasSpanBar = (doc: { timeline: unknown }, layer: Layer) =>
  doc.timeline !== null && layer.kind !== 'frames';

const LABEL: Record<SpanEnd, string> = { from: 'Première', to: 'Dernière' };

export function SpanBar({ layer }: { layer: Layer }) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const bar = useRef<HTMLSpanElement>(null);
  const n = framesOf(doc).length;
  const s = spanIndices(doc, layer);
  const run = s === 'all' || s === 'none' ? { from: 0, to: n - 1 } : s;
  const ends = useSpanEnds(store, layer.id, bar, n, run); // before any early return: a hook
  if (!hasSpanBar(doc, layer)) return null;
  if (s === 'none')
    return (
      <span className="draw-span is-empty" role="note">
        Aucune image
      </span>
    );
  const { from, to } = run;
  const handle = (end: SpanEnd) => (
    <Pressable
      className="draw-span-end"
      aria-label={`${LABEL[end]} image du calque : ${(end === 'from' ? from : to) + 1}`}
      {...ends(end)}
    />
  );
  return (
    <span
      ref={bar}
      className={cls('draw-span', s === 'all' && 'is-all')}
      style={cssVars({ from: n > 1 ? from / (n - 1) : 0, to: n > 1 ? to / (n - 1) : 1 })}
    >
      <span className="draw-span-fill">
        {handle('from')}
        {handle('to')}
      </span>
      <StepMarks layer={layer} bar={bar} n={n} />
      <CompMarks layer={layer} />
    </span>
  );
}
