// An evolving layer's way over the layers (engine/types.ts `MotionPreview`; add-draw-motion § 11, M12): the centre's
// trajectory — a dot per frame, their spacing the ease — and the rotation's arc around the centre, its sense and turns
// as the passage says. In the document's pixels through the view, a line and a dot keeping their screen size; the
// colours are the theme's.
import type { Canvas } from 'fabric';
import type { EngineTheme, MotionPreview } from '../engine/types';

const DOT = 2.5;
const LINE = 1.5;

export function paintMotion(ctx: CanvasRenderingContext2D, canvas: Canvas, m: MotionPreview, theme: EngineTheme) {
  const v = canvas.viewportTransform;
  const z = canvas.getZoom();
  ctx.save();
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
  ctx.fillStyle = theme.accent;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = LINE / z;
  for (const p of m.path) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, DOT / z, 0, 2 * Math.PI);
    ctx.fill();
  }
  const a = m.arc;
  if (a && a.sweep) {
    const rad = (d: number) => (d * Math.PI) / 180;
    ctx.beginPath();
    // a sweep of more than a turn is drawn as a full circle: the turns are the passage's to say
    ctx.arc(a.centre.x, a.centre.y, a.radius, rad(a.from), rad(a.from + a.sweep), a.sweep < 0);
    ctx.stroke();
  }
  ctx.restore();
}
