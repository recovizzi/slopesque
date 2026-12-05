// What the interactive canvas paints around the layers: under them, the pasteboard and the board (its background, or
// the checkerboard of a transparent one, with a soft shadow); over them, the veil on what goes past the board (it
// shows, it can be taken back, the export cuts it), the visible grid, and the guides a gesture snapped to. In the
// document's pixels through the view (Fabric's viewportTransform); the colours are the theme's (the tokens).
import type { Canvas } from 'fabric';
import type { DrawDocument, Guide } from '@slopesque/draw';
import type { EngineTheme } from '../engine/types';

/** A line of the grid every this many px, a stronger one every 4 of them; hidden below this many screen px. */
const GRID_STRONG = 4;
const GRID_MIN_SCREEN = 6;
const CHECK_SCREEN = 8;

function toView(ctx: CanvasRenderingContext2D, canvas: Canvas) {
  const v = canvas.viewportTransform;
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
}

/** Under the layers: the pasteboard, the board's shadow and its background (or the checkerboard). */
export function paintBoard(ctx: CanvasRenderingContext2D, canvas: Canvas, doc: DrawDocument, theme: EngineTheme) {
  const { width: w, height: h, background } = doc.canvas;
  ctx.save();
  ctx.fillStyle = theme.pasteboard;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  toView(ctx, canvas);
  ctx.shadowColor = theme.boardShadow;
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = background ?? theme.checkA;
  ctx.fillRect(0, 0, w, h);
  ctx.shadowColor = 'transparent';
  if (!background) {
    const s = CHECK_SCREEN / canvas.getZoom();
    ctx.fillStyle = theme.checkB;
    for (let y = 0, row = 0; y < h; y += s, row++)
      for (let x = (row % 2) * s; x < w; x += 2 * s) ctx.fillRect(x, y, Math.min(s, w - x), Math.min(s, h - y));
  }
  ctx.restore();
}

/** Over the layers: the veil past the board, the visible grid, the guides. */
export function paintOver(
  ctx: CanvasRenderingContext2D,
  canvas: Canvas,
  doc: DrawDocument,
  theme: EngineTheme,
  guides: readonly Guide[],
) {
  const { width: w, height: h } = doc.canvas;
  const z = canvas.getZoom();
  ctx.save();
  toView(ctx, canvas);
  ctx.beginPath();
  ctx.rect(-1e6, -1e6, 2e6, 2e6);
  ctx.rect(0, 0, w, h);
  ctx.fillStyle = theme.veil;
  ctx.fill('evenodd');
  const step = doc.view.step;
  if (doc.view.grid === 'visible' && step * z >= GRID_MIN_SCREEN) {
    ctx.lineWidth = 1 / z;
    for (let i = step; i < Math.max(w, h); i += step) {
      ctx.strokeStyle = i % (step * GRID_STRONG) ? theme.grid : theme.gridStrong;
      ctx.beginPath();
      if (i < w) line(ctx, i, 0, i, h);
      if (i < h) line(ctx, 0, i, w, i);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = theme.guide;
  ctx.lineWidth = 1.2 / z;
  const reach = 12 / z;
  for (const g of guides) {
    ctx.beginPath();
    if (g.axis === 'x') line(ctx, g.at, g.from - reach, g.at, g.to + reach);
    else line(ctx, g.from - reach, g.at, g.to + reach, g.at);
    ctx.stroke();
  }
  ctx.restore();
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}
