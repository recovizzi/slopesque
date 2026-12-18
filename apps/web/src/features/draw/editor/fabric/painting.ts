// What the interactive canvas paints around its objects (FabricEngine): under them, the board (board.ts) then, in a
// composition, the rest of the project under it; over them, the rest over it, the veil, grid and guides (board.ts),
// in a composition the accent border around the board, an evolving layer's way (motion.ts, M12), the marks a tool
// shows (marks.ts) and the host's (host-marks.ts). The rest of the project is the editor's pictures (engine/types.ts
// `RestView`, rendered by levels/useRest.ts), drawn at 30 % on a paper (the board faded), never chosen; a composition has no
// background of its own: the project's is part of the rest (hidden with it: the checkerboard).
import type { Canvas } from 'fabric';
import type { DrawDocument, Guide } from '@slopesque/draw';
import type { EngineTheme, MotionPreview, PreviewMark, RestPicture, RestView } from '../engine/types';
import { paintBoard, paintOver } from './board';
import type { HostMarks } from '../host';
import { paintMarks } from './marks';
import { paintHostMarks } from './host-marks';
import { paintMotion } from './motion';

/** The rest of the project around a composition: this see-through (design.md § 11). */
const REST_OPACITY = 0.3;

/** What the engine paints with, read at each render. */
export interface Painted {
  doc: DrawDocument;
  theme: EngineTheme;
  guides: readonly Guide[];
  marks: readonly PreviewMark[];
  motion: MotionPreview | null;
  rest: RestView | null;
  hostMarks: HostMarks | null;
}

/** The accent border around the board in a composition: this many screen px wide, this far from the board. */
const BORDER = 2.5;
const BORDER_GAP = 3;

/** Draws in the document's pixels (through the view). */
function inView(ctx: CanvasRenderingContext2D, canvas: Canvas, draw: () => void) {
  const v = canvas.viewportTransform;
  ctx.save();
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
  draw();
  ctx.restore();
}

/** A picture of the rest at 30 % (under: on the paper, over the project's background, both the board's size). */
function paintRest(ctx: CanvasRenderingContext2D, canvas: Canvas, r: RestPicture | null, under?: Painted) {
  inView(ctx, canvas, () => {
    if (under) {
      const { width, height, background } = under.doc.canvas;
      ctx.fillStyle = under.theme.paper;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = REST_OPACITY;
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);
      }
    }
    ctx.globalAlpha = REST_OPACITY; // the over part: no paper
    if (r) ctx.drawImage(r.picture, r.box.x, r.box.y, r.box.w, r.box.h);
  });
}

/** The board of a composition: the accent border around it, a little away from it. */
function paintBorder(ctx: CanvasRenderingContext2D, canvas: Canvas, doc: DrawDocument, theme: EngineTheme) {
  inView(ctx, canvas, () => {
    const z = canvas.getZoom();
    const d = (BORDER_GAP + BORDER / 2) / z;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = BORDER / z;
    ctx.beginPath();
    ctx.roundRect(-d, -d, doc.canvas.width + 2 * d, doc.canvas.height + 2 * d, (BORDER_GAP * 2) / z);
    ctx.stroke();
  });
}

/** The board without its background (a composition's: the background is the rest's). */
const bare = (doc: DrawDocument): DrawDocument =>
  doc.canvas.background ? { ...doc, canvas: { ...doc.canvas, background: null } } : doc;

/** Paints around the canvas' objects at each of its renders (`now`: null, nothing to paint yet). */
export function attachPainting(canvas: Canvas, now: () => Painted | null) {
  canvas.on('before:render', ({ ctx }) => {
    const p = now();
    if (!p) return;
    paintBoard(ctx, canvas, p.rest ? bare(p.doc) : p.doc, p.theme);
    if (p.rest && !p.rest.hidden) paintRest(ctx, canvas, p.rest.under, p);
  });
  canvas.on('after:render', ({ ctx }) => {
    const p = now();
    if (ctx !== canvas.getContext() || !p) return;
    if (p.rest && !p.rest.hidden) paintRest(ctx, canvas, p.rest.over);
    paintOver(ctx, canvas, p.doc, p.theme, p.guides);
    if (p.hostMarks) paintHostMarks(ctx, canvas, p.hostMarks, p.theme);
    if (p.rest) paintBorder(ctx, canvas, p.doc, p.theme);
    if (p.motion) paintMotion(ctx, canvas, p.motion, p.theme);
    paintMarks(ctx, canvas, p.marks, p.theme);
  });
}
