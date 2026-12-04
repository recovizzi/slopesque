// The marks a tool shows over the layers (engine/types.ts, `PreviewMark`): an ink stroke's outline in the accent (the
// stroke chosen inside its layer), or a veil of the accent where the eraser passes. In the document's pixels through
// the view; a line keeps its screen width whatever the zoom; the colours are the theme's.
import type { Canvas } from 'fabric';
import type { EngineTheme, PreviewMark } from '../engine/types';

/** The eraser's trail: the accent, this see-through. */
const VEIL = 0.35;
const LINE = 1.5;

export function paintMarks(
  ctx: CanvasRenderingContext2D,
  canvas: Canvas,
  marks: readonly PreviewMark[],
  theme: EngineTheme,
) {
  if (!marks.length) return;
  const v = canvas.viewportTransform;
  ctx.save();
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
  ctx.fillStyle = theme.accent;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = LINE / canvas.getZoom();
  ctx.lineJoin = 'round';
  for (const m of marks) {
    const p = new Path2D(m.d);
    if (m.fill) {
      ctx.globalAlpha = VEIL;
      ctx.fill(p);
    } else {
      ctx.globalAlpha = 1;
      ctx.stroke(p);
    }
  }
  ctx.restore();
}
