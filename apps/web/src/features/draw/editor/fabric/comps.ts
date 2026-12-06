// The pictures of the compositions (add-draw-motion design.md § 11, § 13): in its parent, a composition is ONE
// picture object — its own recipe at the frame it shows (`compFrameAt`), drawn through steps.ts on a canvas of its
// content's box (its plane: the canvas, not cut to it), then that picture drawn as the layer (its transform, opacity,
// mask and effects: build.ts `buildComp`). The picture is made at the scale it is drawn at — read on the drawing
// context, the view's zoom, the screen's density, the composition's own scale and its parents' all in it — rounded
// up to a power of two: never a small picture enlarged (no blur), never one remade for a small zoom change.
// The cache, one per editor, shared by the interactive canvas and the off-screen renderer, closed with them: the
// pictures by (composition and its version — its layers and timeline —, inner frame, the document's stamps, assets
// and canvas, scale), a least-recently-used list bounded in PIXELS (`COMP_BUDGET`, tuned by the benchmark). Past the
// budget, a picture is kept only in place of pictures not drawn for a while (`HOLD_MS`, longer than a timeline): a
// composition longer than the budget keeps what fits, never chasing its own frames round after round. A
// composition's older versions leave as soon as a new one is drawn. Each object keeps the picture it last drew, so
// a canvas drawn again (a gesture) never makes it twice.
import { FabricObject, StaticCanvas } from 'fabric';
import {
  compFrameAt,
  compView,
  frameIndex,
  levelRecipe,
  stepsBox,
  type CompLayer,
  type DrawDocument,
  type FrameRecipe,
  type Id,
  type Rect,
} from '@slopesque/draw';
import { PixelLru } from '../anim/pixel-lru';
import { measureText } from '../fonts/measure';
import { emptyBox, type BuildContext, type Built, type CompPictures } from './build';
import type { CellCache } from './frames';
import { drawPicture } from './picture';
import { recipeContext, stepObjects } from './steps';

/** The pixels the pictures of compositions may hold together: 24 Mpx (96 MB). The benchmark (tests/e2e/bench/
 *  motion.mjs: 800 px, 150 frames, three levels) needs 1.6 Mpx on a screen of density 1, 7.9 Mpx at density 2 with
 *  its export's: three times that leaves room for larger compositions without holding a panel's memory for nothing. */
export const COMP_BUDGET = 24 * 1024 * 1024;
/** A picture drawn this recently is never let go for another (longer than a timeline's 20 s). */
export const HOLD_MS = 25_000;
/** The longest side of a picture; a larger scale is brought under it. */
const MAX_SIDE = 4096;
/** The smallest scale (a thumbnail of a large composition). */
const MIN_SCALE = 1 / 64;
/** The compositions' recipes known (their box, their readiness). */
const SOURCES = 1024;

/** The power of two at or above `scale` (a hair of tolerance), brought under `MAX_SIDE` for the box. */
export function bucketOf(scale: number, box: Pick<Rect, 'w' | 'h'>): number {
  let b = 2 ** Math.ceil(Math.log2(Math.max(scale, MIN_SCALE)) - 0.01);
  while (Math.max(box.w, box.h) * b > MAX_SIDE && b > MIN_SCALE) b /= 2;
  return b;
}

const refs = new WeakMap<object, number>();
let lastRef = 0;
/** A number per object (the same object, the same number). */
function ref(o: object): number {
  let n = refs.get(o);
  if (n === undefined) refs.set(o, (n = ++lastRef));
  return n;
}

/** A composition's content: its layers and timeline (another object: another version). */
const versionOf = (c: CompLayer) => `${ref(c.layers)}.${ref(c.timeline)}`;

/** What a composition shows on a frame: its recipe there, the box of what it draws (its plane), its context. */
interface Source {
  key: string;
  comp: Id;
  version: string;
  view: DrawDocument;
  recipe: FrameRecipe;
  box: Rect | null;
  ctx: BuildContext;
  /** Its pictures have all they need (checked once). */
  ready: boolean;
}

interface Kept {
  picture: OffscreenCanvas;
  source: Source;
}

/** A picture made: whole, or drawn while something it shows was still on its way (`waits`). */
export interface MadePicture {
  picture: OffscreenCanvas;
  complete: boolean;
  waits: Promise<unknown>[];
}

/** A composition drawn: its picture at the scale it is drawn at, centred on its box. */
class CompObject extends FabricObject {
  private last: { bucket: number; picture: OffscreenCanvas } | null = null;

  constructor(
    private readonly cache: CompCache,
    private readonly source: Source & { box: Rect },
  ) {
    super({
      width: source.box.w,
      height: source.box.h,
      fill: null,
      stroke: null,
      strokeWidth: 0,
      objectCaching: false,
    });
  }

  override _render(ctx: CanvasRenderingContext2D) {
    const m = ctx.getTransform();
    const bucket = bucketOf(Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)), this.source.box);
    let picture = this.last?.bucket === bucket ? this.last.picture : null;
    if (!picture) {
      const made = this.cache.picture(this.source, bucket);
      picture = made.picture;
      this.last = made.complete ? { bucket, picture } : null;
      if (!made.complete) void Promise.all(made.waits).then(() => this.canvas?.requestRenderAll());
    }
    drawPicture(ctx, picture, this.width, this.height);
  }
}

export class CompCache implements CompPictures {
  private readonly sources = new Map<string, Source>();
  private readonly kept: PixelLru<string, Kept>;
  private readonly versions = new Map<Id, string>();
  /** While a picture is made: what its drawing still waits for (a nested composition's included). */
  private waits: Promise<unknown>[] | null = null;

  constructor(
    private readonly cells: CellCache,
    budget = COMP_BUDGET,
    now?: () => number,
  ) {
    // a picture let go is not emptied: an object may still draw it (picture.ts)
    this.kept = new PixelLru<string, Kept>(budget, HOLD_MS, undefined, now);
  }

  /** The pixels kept, and how many pictures (the benchmark). */
  get pixels() {
    return this.kept.pixels;
  }
  get pictures() {
    return this.kept.length;
  }

  /** The frame of its own timeline a composition shows in the context (its parent's frame), and the source's key. */
  private where(comp: CompLayer, ctx: BuildContext, inner?: FrameRecipe) {
    const a = ctx.anim;
    if (!a) return null;
    const parent = a.doc;
    const index = parent.timeline ? Math.max(0, a.frame ? frameIndex(parent, a.frame) : 0) : null;
    const at = inner?.index ?? compFrameAt(parent, comp, index);
    const { width, height } = parent.canvas;
    const doc = `${ref(parent.stamps)}.${ref(parent.assets)}.${width}x${height}`;
    return { parent, at, key: `${comp.id}|${versionOf(comp)}|${at}|${doc}` };
  }

  variant(comp: CompLayer, ctx: BuildContext): readonly unknown[] {
    return [this.where(comp, ctx)?.key];
  }

  build(comp: CompLayer, ctx: BuildContext, inner?: FrameRecipe): Built {
    const w = this.where(comp, ctx, inner);
    if (!w) return { obj: emptyBox(0, 0), centre: { x: 0, y: 0 } };
    const source = this.source(comp, w, ctx, inner);
    const { box } = source;
    const { width, height } = w.parent.canvas;
    if (!box) return { obj: emptyBox(0, 0), centre: { x: 0, y: 0 } };
    const centre = { x: box.x + box.w / 2 - width / 2, y: box.y + box.h / 2 - height / 2 };
    if (!source.ready) {
      const { pending } = stepObjects(source.recipe.steps, this.contextOf(source));
      if (pending.length) return { obj: emptyBox(box.w, box.h), centre, pending: Promise.all(pending) };
      source.ready = true;
    }
    return { obj: new CompObject(this, { ...source, box }), centre };
  }

  private source(
    comp: CompLayer,
    w: { parent: DrawDocument; at: number; key: string },
    ctx: BuildContext,
    inner?: FrameRecipe,
  ) {
    const version = versionOf(comp);
    const was = this.versions.get(comp.id);
    if (was !== version) {
      if (was) this.forget(comp.id, was);
      this.versions.set(comp.id, version);
    }
    let s = this.sources.get(w.key);
    if (s) {
      this.sources.delete(w.key);
      this.sources.set(w.key, s);
      return s;
    }
    const view = compView(w.parent, comp);
    const recipe = inner ?? levelRecipe(view, w.at, { measure: measureText });
    const r = stepsBox(recipe.steps, view.canvas, undefined, measureText);
    const box = r && { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }; // its anti-aliased edges
    s = { key: w.key, comp: comp.id, version, view, recipe, box, ctx, ready: false };
    this.sources.set(w.key, s);
    if (this.sources.size > SOURCES) this.sources.delete(this.sources.keys().next().value!);
    return s;
  }

  private contextOf(s: Source): BuildContext {
    return recipeContext({ blobs: s.ctx.blobs, images: s.ctx.images, comps: this }, s.view, s.recipe, this.cells);
  }

  /** The source's picture at `bucket`: kept, or made now (synchronously: everything it shows is ready, or drawn as
   *  far as it is, then not kept). */
  picture(source: Source & { box: Rect }, bucket: number): MadePicture {
    const key = `${source.key}@${bucket}`;
    const k = this.kept.get(key);
    if (k) return { picture: k.picture, complete: true, waits: [] };
    const outer = this.waits;
    const waits: Promise<unknown>[] = (this.waits = []);
    const picture = this.render(source, bucket);
    this.waits = outer;
    outer?.push(...waits);
    if (!waits.length) this.kept.set(key, { picture, source }, picture.width * picture.height);
    return { picture, complete: !waits.length, waits };
  }

  private render(source: Source & { box: Rect }, b: number): OffscreenCanvas {
    const { box } = source;
    const w = Math.max(1, Math.ceil(box.w * b));
    const h = Math.max(1, Math.ceil(box.h * b));
    const out = new OffscreenCanvas(w, h);
    const canvas = new StaticCanvas(undefined, {
      width: w,
      height: h,
      enableRetinaScaling: false,
      renderOnAddRemove: false,
    });
    try {
      canvas.setViewportTransform([b, 0, 0, b, -box.x * b, -box.y * b]);
      const { objs, pending } = stepObjects(source.recipe.steps, this.contextOf(source));
      this.waits?.push(...pending);
      canvas.add(...objs);
      canvas.renderAll(); // a nested composition makes its own picture here (its waits joining ours)
      out.getContext('2d')?.drawImage(canvas.getElement(), 0, 0);
    } finally {
      void canvas.dispose();
    }
    return out;
  }

  /** A composition's older version: its pictures and sources gone. */
  private forget(comp: Id, version: string) {
    this.kept.deleteWhere(k => k.source.comp === comp && k.source.version === version);
    for (const [key, s] of this.sources) if (s.comp === comp && s.version === version) this.sources.delete(key);
  }

  /** Everything let go (the editor closes). */
  close() {
    this.kept.clear();
    this.sources.clear();
    this.versions.clear();
  }
}
