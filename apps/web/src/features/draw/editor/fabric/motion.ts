// An evolving layer's way over the layers (engine/types.ts `MotionPreview`; add-draw-motion § 5.1, § 11), on a step:
// the accent border around the board, the centre's trajectory — a dot per frame, their spacing the ease — and the
// rotation's arc around the layer's origin, from the passage's start angle (the layer's up), along its sense, an arrow
// at its end; more than a turn, a whole circle and its words (« 1 tour + 90° ») on a pill. In the document's pixels
// through the view, lines, dots and words keeping their screen size; the colours are the theme's.
import type { Canvas } from 'fabric';
import type { EngineTheme, MotionPreview } from '../engine/types';

const DOT = 2.5;
const LINE = 1.5;
const BORDER = 3;
const ARROW = 7;
const WORDS = 12;

const rad = (deg: number) => (deg * Math.PI) / 180;

type Arc = NonNullable<MotionPreview['arc']>;

function paintArc(ctx: CanvasRenderingContext2D, a: Arc, z: number, theme: EngineTheme) {
  const start = rad(a.from - 90); // the layer's up, on the canvas' angles (from +x, clockwise)
  const whole = Math.abs(a.sweep) >= 360;
  const end = start + rad(a.sweep);
  ctx.beginPath();
  if (whole) ctx.arc(a.centre.x, a.centre.y, a.radius, 0, 2 * Math.PI);
  else ctx.arc(a.centre.x, a.centre.y, a.radius, start, end, a.sweep < 0);
  ctx.stroke();
  // the arrow at its end, along the way it turns
  const tip = { x: a.centre.x + a.radius * Math.cos(end), y: a.centre.y + a.radius * Math.sin(end) };
  const along = end + (a.sweep < 0 ? -Math.PI / 2 : Math.PI / 2);
  const s = ARROW / z;
  ctx.beginPath();
  ctx.moveTo(tip.x + s * Math.cos(along), tip.y + s * Math.sin(along));
  ctx.lineTo(tip.x + s * Math.cos(along + 2.5), tip.y + s * Math.sin(along + 2.5));
  ctx.lineTo(tip.x + s * Math.cos(along - 2.5), tip.y + s * Math.sin(along - 2.5));
  ctx.closePath();
  ctx.fill();
  if (!a.words) return;
  const size = WORDS / z;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(a.words).width;
  const at = { x: a.centre.x, y: a.centre.y - a.radius - size * 1.4 };
  ctx.fillStyle = theme.handle;
  ctx.beginPath();
  ctx.roundRect(at.x - w / 2 - size / 2, at.y - size * 0.8, w + size, size * 1.6, size * 0.8);
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(a.words, at.x, at.y);
}

export function paintMotion(ctx: CanvasRenderingContext2D, canvas: Canvas, m: MotionPreview, theme: EngineTheme) {
  const v = canvas.viewportTransform;
  const z = canvas.getZoom();
  ctx.save();
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
  ctx.fillStyle = theme.accent;
  ctx.strokeStyle = theme.accent;
  if (m.border) {
    ctx.lineWidth = BORDER / z;
    const b = m.border;
    const o = BORDER / z / 2;
    ctx.strokeRect(b.x - o, b.y - o, b.w + 2 * o, b.h + 2 * o);
  }
  ctx.lineWidth = LINE / z;
  for (const p of m.path) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, DOT / z, 0, 2 * Math.PI);
    ctx.fill();
  }
  if (m.arc?.sweep) paintArc(ctx, m.arc, z, theme);
  ctx.restore();
}
