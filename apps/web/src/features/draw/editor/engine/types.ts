// The engine behind an interface (openspec add-draw-app, design.md § 6): the editor speaks to the canvas only through
// `DrawEngine` (the interactive view) and `DrawRenderer` (off-screen pictures); the Fabric adapter (../fabric/) is the
// one implementation, the only folder that imports `fabric`. One write direction: a gesture ends in the engine → an
// event in document terms (`transformed`, `pointer`…) → the editor turns it into a model operation → a new document
// → `show(doc)` → the engine reconciles its objects with it, by layer id and revision (a layer's object identity: the
// model shares what did not change). The engine never edits the document; it shows it.
import type {
  BlobId,
  Cell,
  DrawDocument,
  FrameRecipe,
  FramesLayer,
  Guide,
  Id,
  Layer,
  Matrix,
  NodeRef,
  PathNode,
  Pt,
  RecipeStep,
  Rect,
  Rgba,
  SnapResult,
  TextLayer,
  Transform,
} from '@slopesque/draw';

/** The bytes of a document's assets, by id (images, frames sources, mixed or pixelised layers). */
export type DrawBlobs = ReadonlyMap<BlobId, Blob>;

/** What an editor draws with: an engine for its canvas (a new one each time the canvas mounts) and a renderer for its
 *  off-screen pictures, closed with the editor. The host's contract names this, never an adapter. */
export interface EngineKit {
  renderer: DrawRenderer;
  engine(): DrawEngine;
  /** What the compositions' pictures hold now (the benchmark: pixels, pictures). */
  memory?(): { pixels: number; pictures: number };
}

/** The colours the engine paints with, read from the tokens and the editor's sheet (never written in code). */
export interface EngineTheme {
  /** Around the board, and the veil over what goes past it. */
  pasteboard: string;
  veil: string;
  boardShadow: string;
  /** A transparent background's checkerboard. */
  checkA: string;
  checkB: string;
  /** Under the rest of the project, in a composition (faded at 30 % on it). */
  paper: string;
  grid: string;
  gridStrong: string;
  /** The smart guides. */
  guide: string;
  /** The selection: its border and its handles; the frame drawn to choose several layers. */
  accent: string;
  handle: string;
  selection: string;
}

/** How the pointer acts on the canvas: Fabric's selection (move, turn, resize), the points of a vector, the writing of
 *  a text, or a tool's own gestures (`pointer`: the engine only reports them, in document coordinates). */
export type EngineMode =
  { kind: 'select' } | { kind: 'points' } | { kind: 'text' } | { kind: 'pointer'; cursor: string };

/** A pointer event in pointer mode: where on the document (`p`) and in the canvas' own pixels (`screen`). */
export interface EnginePointer {
  type: 'down' | 'move' | 'up';
  p: Pt;
  screen: Pt;
  shift: boolean;
  alt: boolean;
  /** Ctrl or ⌘: no snapping. */
  ctrl: boolean;
}

/** A mark over the layers (document px, SVG path data): the outline of the ink stroke chosen (`fill` false: its line,
 *  in the accent), the trail of the eraser (`fill` true: a veil of the accent). */
export interface PreviewMark {
  d: string;
  fill: boolean;
}

/** An evolving layer's way, shown on one of its steps (add-draw-motion § 5.1, § 11; motion/model.ts makes it,
 *  fabric/motion.ts paints it over the layers, in the theme's colours). The other step's ghost is a preview layer. */
export interface MotionPreview {
  /** The centre's trajectory, one point per frame (document px): the spacing shows the ease. */
  path: readonly Pt[];
  /** The rotation's arc around the layer's origin, an arrow at its end: from `from` (degrees, the layer's up being
   *  0, clockwise), turning by `sweep` (signed, turns included: more than a turn is a circle and its `words`, « 1 tour
   *  + 90° »). */
  arc: { centre: Pt; radius: number; from: number; sweep: number; words: string | null } | null;
  /** The accent border around the board (document px): the frame shown is a step. */
  border: Rect | null;
}

/** What a tool shows while it draws, never part of the document: layers being made, the guides it snapped to, marks. */
export interface Preview {
  layers?: readonly Layer[];
  guides?: readonly Guide[];
  /** Points to show with their handles, in document coordinates (the pen's path being drawn); `chosen`: the one lit. */
  nodes?: { nodes: readonly PathNode[]; chosen: number | null };
  marks?: readonly PreviewMark[];
  /** An evolving layer's way: its trajectory, its rotation's arc, the board's border (add-draw-motion § 11). */
  motion?: MotionPreview;
}

/** A picture of the rest of the project, in the open level's plane (document px: `box`). */
export interface RestPicture {
  picture: CanvasImageSource;
  box: Rect;
}

/** In a composition, the rest of the project around it (add-draw-motion § 11, M13 renders the pictures): what lies
 *  under it and over it, drawn at 30 % and never chosen; `hidden`: « Voir le reste » off. */
export interface RestView {
  under: RestPicture | null;
  over: RestPicture | null;
  hidden: boolean;
}

/** A node of a layer chosen with Points (its layer, its path, subpath and index: the model's NodeRef). */
export interface ChosenNode extends NodeRef {
  id: Id;
}

/** A gesture of the Points mode, in the layer's local plane (the model's node operations; engine/nodes.ts). */
export type NodeEdit =
  | { kind: 'move'; node: ChosenNode; p: Pt }
  | { kind: 'handle'; node: ChosenNode; which: 'in' | 'out'; at: Pt }
  | { kind: 'insert'; id: Id; at: { item: Id; sub: number; seg: number }; t: number };

export interface ViewState {
  /** Screen px per document px. */
  zoom: number;
}

/** The view: zoom (at a point of the canvas, in its own px), pan, fit the board in the free area, 100 %. */
export interface ViewControl {
  get(): ViewState;
  zoomTo(zoom: number, at?: Pt): void;
  zoomBy(factor: number, at?: Pt): void;
  panBy(dx: number, dy: number): void;
  /** The board as large as it fits in the free area, centred. */
  fit(): void;
  /** 100 %, the board's centre in the middle of the free area. */
  actual(): void;
  /** The free area (between the tools and the layers, below the top bar, above the bottom bars), in the host's px:
   *  where `fit` and `actual` centre the board. */
  setFrame(frame: Rect): void;
}

/** A layer's transform after a gesture. */
export interface TransformChange {
  id: Id;
  t: Transform;
}

/** A text written on the canvas, when its writing ends (Échap, a click beside it, the focus gone, another tool, a new
 *  document shown): the layer as written — its text, and its place (the box grew from where it reads) —, `created`
 *  when it is a new text, not in the document yet (the editor adds it; empty: nothing), `chosen` when it stays the
 *  chosen layer (false: a click on the canvas ended the writing, and chose what it chose). */
export interface Written {
  layer: TextLayer;
  created: boolean;
  chosen: boolean;
}

export interface EngineEvents {
  /** A gesture on selected layers ended (moved, turned, resized); `turned`: a rotation gesture's cumulative signed
   *  angle (degrees, clockwise positive, turns included: a gesture of a turn and a quarter is 450), null for another
   *  gesture — an evolving layer's sense and turns come from it (the model's `FrameEdit.turned`). */
  transformed?(changes: readonly TransformChange[], turned: number | null): void;
  /** The person chose layers on the canvas (a click, a frame drawn, Maj + click). */
  selection?(ids: readonly Id[]): void;
  /** In pointer mode: the gestures of the active tool. */
  pointer?(e: EnginePointer): void;
  /** A double click on the canvas, in any mode: where (document px), and the top visible layer there. */
  doubleClick?(e: { p: Pt; id: Id | null }): void;
  view?(v: ViewState): void;
  /** In points mode: a node chosen by a click (null: none, a click elsewhere). */
  nodeChosen?(node: ChosenNode | null): void;
  /** In points mode: a node or a handle dragged, a node added (double-click on a segment): the edit to make. */
  nodeEdited?(edit: NodeEdit): void;
  /** A text's writing ended (`write`, a click on a text in text mode, a double click on one in select mode). */
  written?(w: Written): void;
}

/** Snaps a box being moved (document px): the delta to apply and the guides to show; null: no snapping. */
export type Snapper = (box: Rect, moving: readonly Id[]) => SnapResult | null;

export interface DrawEngine {
  /** Puts the engine's canvases into `host` (sized to it × devicePixelRatio, followed as it resizes). */
  mount(host: HTMLElement, theme: EngineTheme): void;
  /** Releases everything; the canvases leave the host at once (a StrictMode remount never meets them). */
  dispose(): Promise<void>;
  theme(theme: EngineTheme): void;
  /** Shows this document — the editor gives the open level on its current frame (store/levels.ts `frameDoc`: each
   *  evolving layer at its state there, a layer whose kind changed built again) —: objects reconciled by layer id and
   *  revision. `frame`: the level's current frame (its animated layers' cells). */
  show(doc: DrawDocument, blobs: DrawBlobs, frame: Id | null): void;
  /** The onion skin: the frame before drawn at 30 % under the current one (an animation's frames layer). */
  onion(on: boolean): void;
  /** In a composition: the rest of the project around the level shown (null: the project, nothing around). */
  rest(view: RestView | null): void;
  mode(m: EngineMode): void;
  /** Chooses these layers on the canvas (without a `selection` event). */
  select(ids: readonly Id[]): void;
  /** In points mode: lights this node of a chosen layer (without a `nodeChosen` event). */
  chooseNode(node: ChosenNode | null): void;
  preview(p: Preview | null): void;
  /** Space held: dragging moves the view, whatever the mode. */
  space(held: boolean): void;
  snapper(s: Snapper | null): void;
  /** The top visible layer under a document point. */
  hit(p: Pt): Id | null;
  /** The colour shown at a document point (the eyedropper); null outside the canvas. */
  sample(p: Pt): Rgba | null;
  /** A text is being written on the canvas: the editor's shortcuts stand aside. */
  editing(): boolean;
  /** Starts writing a new text (a layer not in the document yet, at its place); its end: `written`. In text mode, a
   *  click on a text writes it again; a click elsewhere goes to the tool, as in pointer mode (it calls `write`). */
  write(layer: TextLayer): void;
  readonly view: ViewControl;
  on(events: EngineEvents): () => void;
}

export interface RenderOptions {
  /** The longest side (px); null: the canvas' own size. */
  maxSide: number | null;
  type: 'image/png' | 'image/webp';
  quality: number;
  /** An animation's frame (null: the first one). */
  frame: Id | null;
}

export interface FramePixelsOptions {
  maxSide: number | null;
  frame: Id;
}

/** Some layers rendered (« Mixer » in a picture, « Pixelliser », the layers panel's thumbnails). */
export interface LayersRenderOptions {
  /** The longest side (px); null: the box's own pixels (a mix: integer pixels, one per board pixel). */
  maxSide: number | null;
  /** `auto`: WebP 0.92 when every pixel is opaque, else PNG (lossless edges and transparency). */
  type: 'image/png' | 'image/webp' | 'auto';
  /** The animation frame drawn (an animated layer: its cell on it; frame null: the first) — add-draw-app 4.6. */
  at?: { doc: DrawDocument; frame: Id | null };
}

/** Steps of one level's recipe to draw: the level seen as a document (its stamps, canvas, assets), the recipe they
 *  come from (its frame: the cells'), the steps, and the matrix from the level's plane to the picture's. */
export interface RecipePart {
  view: DrawDocument;
  recipe: FrameRecipe;
  steps: readonly RecipeStep[];
  matrix: Matrix;
}

/** A picture rendered: its bytes and its pixels. */
export interface RenderedPicture {
  blob: Blob;
  w: number;
  h: number;
}

/** Pictures of a document, rendered off screen (never from the interactive canvas). */
export interface DrawRenderer {
  /** The work as an image: its board (« Libre »: cropped to its content), at most `maxSide` px on its long side. */
  still(doc: DrawDocument, blobs: DrawBlobs, o: RenderOptions): Promise<Blob>;
  /** These layers as they are shown (their transforms, opacity, masks and effects), bottom first, without the
   *  background, in `box` (board px) — added for the layers panel and « Mixer » (add-draw-app 2.17, 2.19). */
  layers(layers: readonly Layer[], blobs: DrawBlobs, box: Rect, o: LayersRenderOptions): Promise<RenderedPicture>;
  /** An animation's frame as pixels, the still's box at most `maxSide` px (the GIF's frames) — add-draw-app 4.10. */
  pixels(doc: DrawDocument, blobs: DrawBlobs, o: FramePixelsOptions): Promise<ImageData>;
  /** A cell of an animated layer — its base, then its stamps — as a PNG at the layer's w × h (a flattening, the
   *  picture a layer keeps when the animation becomes still) — add-draw-app 4.6. */
  cell(doc: DrawDocument, blobs: DrawBlobs, layer: FramesLayer, cell: Cell): Promise<RenderedPicture>;
  /** Parts of recipes, bottom first, without a background, in `box` (px of the picture's plane) at `scale` (picture
   *  px per plane px): a baked mix's or a frozen composition's pictures (scale 1, `type` as a mix's) —
   *  add-draw-motion § 8. */
  parts(
    parts: readonly RecipePart[],
    blobs: DrawBlobs,
    box: Rect,
    o: { scale: number; type: LayersRenderOptions['type'] },
  ): Promise<RenderedPicture>;
  /** The same, as a bitmap to draw (the rest of the project around a composition, add-draw-motion § 11). */
  bitmap(parts: readonly RecipePart[], blobs: DrawBlobs, box: Rect, scale: number): Promise<ImageBitmap>;
  /** Its caches released — once the stills and pixels being rendered are done. */
  dispose(): void;
}
