// What the interactive canvas paints around its objects (FabricEngine): under them, the board (board.ts) then, in a
// composition, the rest of the project under it; over them, the rest over it, the veil, grid and guides (board.ts),
// an evolving layer's way (motion.ts, M12) and the marks a tool shows (marks.ts). The rest of the project is the
// editor's pictures (engine/types.ts `RestView`, M13 renders them), drawn at 30 %, never chosen.
import type { Canvas } from 'fabric';
import type { DrawDocument, Guide } from '@slopesque/draw';
import type { EngineTheme, MotionPreview, PreviewMark, RestPicture, RestView } from '../engine/types';
import { paintBoard, paintOver } from './board';
import { paintMarks } from './marks';
import { paintMotion } from './motion';

/** The rest of the project around a composition: this see-through (design.md § 11). */
export const REST_OPACITY = 0.3;

/** What the engine paints with, read at each render. */
export interface Painted {
  doc: DrawDocument;
  theme: EngineTheme;
  guides: readonly Guide[];
  marks: readonly PreviewMark[];
  motion: MotionPreview | null;
  rest: RestView | null;
}

function paintRest(ctx: CanvasRenderingContext2D, canvas: Canvas, r: RestPicture | null | undefined) {
  if (!r) return;
  const v = canvas.viewportTransform;
  ctx.save();
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
  ctx.globalAlpha = REST_OPACITY;
  ctx.drawImage(r.picture, r.box.x, r.box.y, r.box.w, r.box.h);
  ctx.restore();
}

/** Paints around the canvas' objects at each of its renders (`now`: null, nothing to paint yet). */
export function attachPainting(canvas: Canvas, now: () => Painted | null) {
  canvas.on('before:render', ({ ctx }) => {
    const p = now();
    if (!p) return;
    paintBoard(ctx, canvas, p.doc, p.theme);
    if (!p.rest?.hidden) paintRest(ctx, canvas, p.rest?.under);
  });
  canvas.on('after:render', ({ ctx }) => {
    const p = now();
    if (ctx !== canvas.getContext() || !p) return;
    if (!p.rest?.hidden) paintRest(ctx, canvas, p.rest?.over);
    paintOver(ctx, canvas, p.doc, p.theme, p.guides);
    if (p.motion) paintMotion(ctx, canvas, p.motion, p.theme);
    paintMarks(ctx, canvas, p.marks, p.theme);
  });
}
