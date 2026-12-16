// @slopesque/draw — the pure drawing model of « Dessin » (openspec add-draw-app, design.md § 1–3, 5; add-book-app,
// design.md § 3): no DOM, no I/O, usable by the web editor, the book's model and, one day, by the server. One file per
// concern:
//   schema.ts, types.ts   the document v3 (zod) and its types       document.ts  parseDocument, emptyDocument
//   schema/               its parts, the evolution's steps, a rich  upgrade.ts   v1, v2 → v3 (upgradeDocument)
//                         layer's text (rich.ts)                    rich-text.ts what the model reads of that text
//   formats.ts            FORMATS, formatSize, fitSide               profile.ts   EditorProfile, FULL_PROFILE, limits
//   palette.ts, colour.ts the two colours, swatches, backgrounds     names.ts     default layer names
//   layers.ts             new layers (makeShape, makeText…)           history.ts   undo / redo snapshots, by level
//   weight.ts             projectBytes: what a project weighs (the 40 MB)
//   kept-history.ts       the undo steps kept with a work: differences (delta.ts), budget
//   ids.ts, refs.ts       new ids; what a layer refers to (blobs, stamps)
//   colour-mix.ts         colours and paints mixed (the evolution's steps)
//   op-result.ts, layer-update.ts, rendered.ts  what the operations share: refusals, layer updates, rendered pictures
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
//   anim/                 the animation: timeline queries and frame actions, delays, spans, still ↔ animated, cells and
//                         stamps, what the web renders (render-job.ts: a box and groups of recipes, for the mixes and
//                         the cells alike), the cells to render after a step (cell-job.ts), frame recipes (recursive),
//                         a composition's time, a layer's pose and its state at a frame (`layerAt`), import admission
//                         and re-timing, the WebP and APNG muxers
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
export { DocumentSchema, FONT_KEYS, FONT_NAME_MAX, MAX_TURNS, TEXT_MAX } from './schema.js';
export {
  type Asset,
  type BlobId,
  type Cell,
  type CompLayer,
  type DrawDocument,
  type Ease,
  type Effect,
  type EffectKind,
  type FontKey,
  type FormatKey,
  type Frame,
  type FramesLayer,
  type Id,
  type ImageLayer,
  type InkLayer,
  type InkStroke,
  type Layer,
  type LayerKind,
  type MaskStroke,
  type MotionKey,
  type NodeKind,
  type Paint,
  type Palette,
  type Path,
  type PathNode,
  type Playback,
  type Pose,
  type Pt,
  type Rect,
  type Rgba,
  type ShapeKind,
  type ShapeLayer,
  type Spin,
  type Stroke,
  type Subpath,
  type TextLayer,
  type TextMode,
  type Timeline,
  type Transform,
  type VectorLayer,
  type ZoneLayer,
} from './types.js';
export { emptyDocument, parseDocument } from './document.js';
export type { Pin, RichDoc, RichLayer, RichNode, TextFont, VAlign } from './types.js';
export { fitSide, FORMATS, formatSize, type Size } from './formats.js';
export {
  ANIM_LIMITS,
  type AnimLimits,
  DRAW_FORMATS,
  type EditorProfile,
  FULL_PROFILE,
  MAX_SIDE,
  type NudgeUnit,
  PROJECT_BYTES,
  type ToolId,
} from './profile.js';
export { colourParts, formatColour, opaqueHex, withAlpha } from './colour.js';
export {
  BACKGROUNDS,
  BLACK,
  blackWhiteOn,
  type ColourRole,
  DEFAULT_PALETTE,
  inkColour,
  paintColour,
  QUICK_SWATCHES,
  WHITE,
} from './palette.js';
export { BACKGROUND_NAMES, FORMAT_NAMES, LAYER_NAMES } from './names.js';
export { makeComp, makeImage, makeInk, makeShape, makeText, makeVector, makeZone, strokeOf } from './layers.js';
export { newId } from './ids.js';
export {
  createHistory,
  type DrawHistory,
  endGesture,
  type HistoryMove,
  projectSnapshot,
  push,
  redo,
  replacePresent,
  type Snapshot,
  undo,
} from './history.js';
export { estimateWeight, projectBytes, weightSamples } from './weight.js';
export { keepHistory, type KeptStep, restoreHistory } from './kept-history.js';
export {
  compAt,
  compView,
  deepestLevel,
  type LevelPath,
  levelView,
  PROJECT_LEVEL,
  sameLevel,
  withinLevel,
} from './levels/lens.js';
export { compMatrix, countLayers, pruneAssets, referencedBlobs } from './levels/tree.js';
export {
  applyLinear,
  applyMatrix,
  IDENTITY_MATRIX,
  invertMatrix,
  layerMatrix,
  type Matrix,
  multiplyMatrix,
  normaliseAngle,
  toCanvas,
  toLocal,
  transformAt,
  transformSubpaths,
} from './geometry/matrix.js';
export {
  contentBounds,
  estimateText,
  layerBounds,
  layerCorners,
  localBounds,
  rectCorners,
  type TextMeasure,
  unionRects,
} from './geometry/bounds.js';
export { containImage, fitImage, freeSizeFor, type PictureFit } from './geometry/fit.js';
export { shapePath } from './geometry/shape-path.js';
export { nearestOnPath, pathBounds, pathD } from './geometry/bezier.js';
export { type NodeRef } from './geometry/nodes.js';
export {
  type Guide,
  SNAP_TOLERANCE,
  snapAngle,
  snapBox,
  type SnapOptions,
  snapPoint,
  type SnapResult,
} from './geometry/snap.js';
export { type OpResult, type Refusal } from './op-result.js';
export { layerById, updateLayer } from './layer-update.js';
export {
  addLayer,
  coverBox,
  duplicateLayers,
  lowerLayer,
  moveLayer,
  raiseLayer,
  removeLayers,
  renameLayer,
  setHidden,
  setLocked,
  setLockRatio,
  setOpacity,
  setPin,
  setTransform,
  translateLayers,
} from './ops/layers.js';
export { recolour, rememberColour, setColour, swapColours, toggleBlackWhite } from './ops/paint.js';
export { deleteNode, insertNode, layerPaths, moveHandle, moveNode, setNodeKind } from './ops/paths.js';
export { growCanvas, reframe, type ReframeMode, setBackground, setFormat, setView, sideOf } from './ops/canvas.js';
// ink, masks, mixing, SVG
export { INK_DEFAULTS, inkOutlineD, inkStrokePath, maskFeather, maskOutline } from './geometry/outline.js';
export { isMasked, maskSteps } from './geometry/mask.js';
export { faintestPaint, gradientGeometry, GRAIN_TILE, grainNoise } from './geometry/effects.js';
export { addInkStroke, inkStrokeAt, moveInkStroke, recolourInkStroke, removeInkStroke } from './ops/ink.js';
export { addMaskStroke, clearMask } from './ops/mask.js';
export { bucketFill } from './ops/bucket.js';
export { setZone, ZONE_AMOUNT, type ZoneSettings } from './ops/zone.js';
export { editText, styleTexts, type TextStyle } from './ops/text.js';
// the rich text layer (its text is its host's: the model reads what it needs, rich-text.ts)
export { RichDocSchema, TextFontSchema, VALIGNS } from './schema.js';
export { makeRich } from './layers.js';
export * from './ops/rich.js';
export * from './rich-text.js';
// the Texte tool
export { applyEffects, defaultEffect, effectOf, type EffectOf, setEffect, takesEffect } from './ops/effects.js';
export { type MixReason, mixSources } from './mix/sources.js';
export { type BooleanInput, type BooleanOp, centredVector, planMix, rasterBox } from './mix/plan.js';
export { applyBoolean, applyPixelise, applyRasterMix, applyVectorMix, planPixelise } from './mix/apply.js';
// mixing what varies in time, freezing a composition, a composition into frames
export { applyBake, planBake } from './mix/bake.js';
export { applyFreeze, planFreeze } from './mix/freeze.js';
export { applyCompIntoFrames, planCompIntoFrames } from './mix/comp-into-frames.js';
export { stepsBox } from './mix/box.js';
export { compose, composeRefusal, fitParentTimeline, setPlayback } from './ops/comp.js';
export { layerCopy, type LayerCopy, pasteLayers, stillCopy, stillCopyPlan, type StillPicture } from './ops/paste.js';
export { chainMotion, chainRefusal, chainRoom, chainStart } from './ops/chain.js';
export { type SvgBlocker, svgBlockers, type SvgFont, type SvgFonts, toSvg } from './svg/svg.js';
// reading an SVG file (its import as vectors: the editor walks the sanitised tree)
export { numberList, parsePathData } from './svg/read-path.js';
export { ellipseSubpath, matrixScale, parseTransform, polySubpath, rectSubpath } from './svg/read-shapes.js';
export { fadeColour, SVG_BLACK, svgColour, svgOpacity, svgPaint, type SvgPaint } from './svg/read-paint.js';
// the animation (anim/)
export {
  frameIndex,
  frameRange,
  framesOf,
  orderedFrames,
  spanIndices,
  stepFrame,
  totalMs,
  visibleAt,
} from './anim/timeline.js';
export {
  addFrame,
  boomerangFrames,
  deleteFrames,
  duplicateFrames,
  everyOtherFrame,
  keepFrames,
  reverseFrames,
} from './anim/frames.js';
export { changeSpeed, setDelays } from './anim/delays.js';
export { clearSpan, makeAnimated, setSpan } from './anim/still.js';
export { applyCellJob, cellJob, type CellJob } from './anim/cell-job.js';
export { type RenderedAsset } from './rendered.js';
export { type RenderJob } from './anim/render-job.js';
export { addedStamps, decomposeMatrix, FLATTEN_AT, mixIntoFrames, restampFrames, stampFrames } from './anim/cells.js';
export { cellRecipe, frameRecipe, type FrameRecipe, levelRecipe, type RecipeStep } from './anim/recipe.js';
export { compCoverage, compFrameAt } from './anim/comp-time.js';
export { shownBounds } from './anim/shown-bounds.js';
export { drawnOfShown, layerAt, passageAt, stepIndices, trajectory } from './anim/motion.js';
export { poseOf, withMotion } from './anim/pose.js';
// the evolution: eases, colours in OKLab, rotation, paths and texts on their way, the frame view
export { EASE_CURVES, easeAt, evolutionEase } from './anim/ease.js';
export { rotationArc } from './anim/rotation.js';
export { pathsFade } from './anim/match.js';
export { countApplies, graphemes, resolveTextMode, type TextPhase } from './anim/text-motion.js';
export { type Drawn, type Reveal } from './anim/interpolate.js';
export { type FrameEdit, frameView, settleFrameEdit } from './anim/frame-edit.js';
export { spanOverSteps } from './anim/frame-step.js';
export {
  addMotionFrames,
  framesThatFit,
  MOTION_FPS,
  MOTION_MIN_FRAMES,
  motionCoverage,
  moveStep,
  type PassagePatch,
  removeStep,
  setPassage,
  startMotion,
  stopMotion,
} from './ops/motion.js';
export { evolveBlock, evolveFor, evolveRoom, type EvolveStart, evolveStart, startMotions } from './ops/evolve.js';
export { frameRate, framesIn, lengthFrames, type LengthUnit, switchLength } from './ops/length.js';
export {
  type Admission,
  admitAnimation,
  type AnimFigures,
  type AnimInfo,
  type ReductionPlan,
  type SourceFrame,
} from './anim/admission.js';
export { addAnimatedLayer, type AnimatedSource } from './anim/import.js';
export { muxAnimatedWebp, readStillWebp } from './anim/webp-mux.js';
export { type WebpFrame } from './anim/webp-mux.js';
export { crc32, muxApng } from './anim/apng-mux.js';
export { type PngFrame } from './anim/apng-mux.js';
