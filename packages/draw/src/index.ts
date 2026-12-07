// @slopesque/draw — the pure drawing model of « Dessin » (openspec add-draw-app, design.md § 1–3, 5): no DOM, no I/O,
// usable by the web editor and, one day, by the server. One file per concern:
//   schema.ts, types.ts   the document v2 (zod) and its types       document.ts  parseDocument, emptyDocument
//   schema/               its parts, and the evolution's steps      upgrade.ts   v1 → v2 (upgradeDocument)
//   formats.ts            FORMATS, formatSize, fitSide               profile.ts   EditorProfile, FULL_PROFILE, limits
//   palette.ts, colour.ts the two colours, swatches, backgrounds     names.ts     default layer names
//   layers.ts             new layers (makeShape, makeText…)           history.ts   undo / redo snapshots, by level
//   weight.ts             projectBytes: what a project weighs (the 40 MB)
//   kept-history.ts       the undo steps kept with a work: differences, budget
//   levels/               the layer tree (compositions hold layers): its walks (tree.ts), new ids for a copied
//                         level (rekey.ts) and the level lens
//                         (lens.ts: a composition seen as a document, every operation applied to it as it is)
//   geometry/             matrices, bounds, fitting and « Libre », shape → path, Bézier paths, snapping, the outline
//                         of a freehand stroke (perfect-freehand), the effects' reach and gradients
//   ops/                  the operations (ink.ts: the brush's strokes, mask.ts: the eraser, comp.ts: compositions)
//   mix/                  « Mixer », « Combiner », « Pixelliser »: the plan, then the result put in the document;
//                         what varies in time baked (bake.ts), « Figer en images » (freeze.ts), a composition
//                         flattened into frames (comp-into-frames.ts): what to render, then the pictures taken
//   svg/                  the SVG of a vector document, and why a document cannot be one; an SVG file read
//   anim/                 the animation: timeline queries and frame actions, delays, spans, still ↔ animated, cells
//                         and stamps, frame recipes (recursive), a composition's time, a layer's pose and its state
//                         at a frame (`layerAt`), import admission and re-timing, the WebP and APNG muxers
//
// Dependencies point down: the root (types, op-result.ts, layer-update.ts, rendered.ts) and geometry/ depend on nothing
// above them, then levels/, then anim/, then ops/, mix/ and svg/. A helper several of these folders share lives in the
// root or in geometry/, never in ops/.
//
// Levels (add-draw-motion design.md § 3): an operation works on a LEVEL seen as a document — the project itself, or
// a composition through `levelView` / `withinLevel` —, never on a path; the history and the kept steps hold the whole
// document and the level of each step.
//
// Operations: flat named exports, pure `(doc, target…, args) → DrawDocument`. They share structure (a new root, a
// new layer list, the touched layers new, the rest the same objects) and give back the SAME document when nothing
// changes, so `next === doc` means « no step » for the history. Targets are layer ids (`id`, or `ids` for the
// operations named in the plural); positions are canvas pixels, except node positions (the layer's local plane). An
// operation a limit can refuse returns an `OpResult` ({ ok: true, doc } or { ok: false, refusal }) instead, worded by
// the editor; limits always come from the `EditorProfile` given. Nothing here throws on a person's input.
export * from './schema.js';
export * from './types.js';
export * from './document.js';
export * from './formats.js';
export * from './profile.js';
export * from './colour.js';
export * from './palette.js';
export * from './names.js';
export * from './layers.js';
export * from './ids.js';
export * from './history.js';
export * from './weight.js';
export * from './kept-history.js';
export * from './upgrade.js';
export * from './levels/lens.js';
export * from './levels/tree.js';
export * from './levels/rekey.js';
export {
  IDENTITY_MATRIX,
  applyMatrix,
  applyLinear,
  invertMatrix,
  layerMatrix,
  layerScale,
  localPoints,
  multiplyMatrix,
  normaliseAngle,
  toCanvas,
  toLocal,
  transformAt,
  transformSubpaths,
  type Matrix,
} from './geometry/matrix.js';
export {
  compCentring,
  contentBounds,
  estimateText,
  layerBounds,
  layerCorners,
  localBounds,
  rectCorners,
  rotatedBox,
  unionRects,
  type CanvasSize,
  type TextMeasure,
} from './geometry/bounds.js';
export { containImage, freeSizeFor, growFree, rotatedSize } from './geometry/fit.js';
export { ARC_K, arrowHeadLength, polygonPoints, shapePath, shapeSubpaths } from './geometry/shape-path.js';
export {
  cubicAt,
  nearestOnPath,
  pathBounds,
  pathD,
  segments,
  splitCubic,
  type PathHit,
  type Segment,
} from './geometry/bezier.js';
export type { NodeRef } from './geometry/nodes.js';
export * from './geometry/snap.js';
export * from './op-result.js';
export * from './layer-update.js';
export * from './ops/layers.js';
export * from './ops/paint.js';
export * from './ops/paths.js';
export * from './ops/canvas.js';
// ink, masks, mixing, SVG (add-draw-app tasks 2.1, 2.8, 2.18, 3.1)
export * from './geometry/outline.js';
export * from './geometry/mask.js';
export * from './geometry/text.js';
export * from './geometry/effects.js';
export * from './ops/ink.js';
export * from './ops/mask.js';
export * from './ops/bucket.js';
export * from './ops/zone.js';
export * from './ops/text.js'; // the Texte tool (add-draw-app task 2.7)
export * from './ops/effects.js';
export * from './mix/sources.js';
export * from './mix/plan.js';
export * from './mix/apply.js';
// mixing what varies in time, freezing a composition, a composition into frames (add-draw-motion M9c)
export * from './mix/bake.js';
export * from './mix/freeze.js';
export * from './mix/comp-into-frames.js';
export { pixelBox, stepsBox } from './mix/box.js';
export * from './ops/comp.js';
export * from './ops/paste.js';
export * from './ops/chain.js';
export {
  svgBlockers,
  svgView,
  toSvg,
  SVG_EFFECTS,
  type SvgBlocker,
  type SvgFont,
  type SvgFonts,
  type SvgOptions,
} from './svg/svg.js';
// reading an SVG file (its import as vectors: the editor walks the sanitised tree)
export { numberList, parsePathData } from './svg/read-path.js';
export { ellipseSubpath, matrixScale, parseTransform, polySubpath, rectSubpath } from './svg/read-shapes.js';
export { fadeColour, svgColour, svgOpacity, svgPaint, SVG_BLACK, type SvgPaint } from './svg/read-paint.js';
// the animation (anim/)
export * from './anim/timeline.js';
export * from './anim/frames.js';
export * from './anim/delays.js';
export * from './anim/still.js';
export * from './rendered.js';
export * from './anim/cells.js';
export * from './anim/recipe.js';
export * from './anim/comp-time.js';
export * from './anim/motion.js';
export * from './anim/clip-motion.js';
export * from './anim/pose.js';
// the evolution (add-draw-motion M9b): eases, colours in OKLab, rotation, paths and texts on their way, the frame view
export * from './anim/ease.js';
export * from './colour-mix.js';
export * from './anim/rotation.js';
export { pathsFade, preparePaths, mixPaths, type PreparedPaths } from './anim/match.js';
export * from './anim/text-motion.js';
export { mixLayer, mixTransform, type Drawn, type Mixed, type MixContext, type Reveal } from './anim/interpolate.js';
export * from './anim/frame-edit.js';
export * from './ops/motion.js';
export * from './ops/length.js';
export * from './anim/admission.js';
export * from './anim/import.js';
export { muxAnimatedWebp, readStillWebp, WebpMuxError } from './anim/webp-mux.js';
export type { MuxOptions, StillWebp, WebpFrame, WebpMuxErrorCode } from './anim/webp-mux.js';
export { apngDelay, ApngMuxError, crc32, muxApng, readStillPng } from './anim/apng-mux.js';
export type { ApngMuxErrorCode, PngFrame, StillPng } from './anim/apng-mux.js';
