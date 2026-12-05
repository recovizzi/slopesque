// The reconciliation of the document with Fabric's objects (design.md § 6): one object per layer, found by its id.
// A layer's object is built again only when its content changed — the model shares what did not change, so the same
// layer object means the same revision, and a moved layer keeps every field but its transform; a layer whose
// placement, visibility, lock or opacity changed only gets its object's properties set. Objects whose layer left the
// document are removed; the order is the document's (bottom first). Layers a gesture just moved are `dirty`: their
// objects are set again from the document even when it did not change (a locked layer the gesture moved goes back).
// The editor shows a level on its frame (an evolving layer at its state there: another object whose placement alone
// changed is only set again; another colour or kind builds it again).
import type { FabricObject } from 'fabric';
import { drawnOfShown, type DrawDocument, type Id, type Layer, type Pt } from '@slopesque/draw';
import { buildLayer, type BuildContext } from './build';
import { effectCaching } from './effects';
import { framesVariant, shownAt } from './frames';
import { place } from './place';

/** What the scene needs of Fabric's canvas (a test gives its own). */
export interface SceneHost {
  getObjects(): FabricObject[];
  insertAt(index: number, ...objects: FabricObject[]): number;
  remove(...objects: FabricObject[]): FabricObject[];
  moveObjectTo(object: FabricObject, index: number): boolean;
}

interface Entry {
  layer: Layer;
  obj: FabricObject;
  centre: Pt;
  /** Its picture decoded since it was built: build it again. */
  stale: boolean;
  /** What else it was built from (an animated layer: its cell on the frame shown, the onion's; frames.ts). */
  variant: readonly unknown[];
}

const variantOf = (layer: Layer, ctx: BuildContext): readonly unknown[] =>
  layer.kind === 'frames'
    ? framesVariant(layer, ctx)
    : layer.kind === 'comp'
      ? (ctx.comps?.variant(layer, ctx) ?? [])
      : layer.kind === 'text'
        ? [drawnOfShown(layer)] // an evolving text: what it reveals, its « Fondu »'s two texts (fabric/drawn.ts)
        : [];
const sameVariant = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** The fields that only place or show a layer: changing them never rebuilds its object. */
const PLACEMENT = new Set<string>(['t', 'name', 'hidden', 'locked', 'opacity']);

/** The layer's content changed (another revision than its object's). */
export function contentChanged(prev: Layer, next: Layer): boolean {
  if (prev === next) return false;
  if (prev.kind !== next.kind) return true;
  const a: Record<string, unknown> = prev;
  const b: Record<string, unknown> = next;
  return Object.keys(b).some(k => !PLACEMENT.has(k) && a[k] !== b[k]);
}

/** The object's place, visibility and locks from its layer. A locked layer can be chosen, never moved; a layer whose
 *  ratio is locked has no side handles (its corners keep the ratio). */
function applyState(obj: FabricObject, layer: Layer, centre: Pt, shown: boolean) {
  place(obj, layer.t, centre);
  const locked = layer.locked;
  obj.set({
    visible: shown,
    evented: shown,
    opacity: layer.opacity,
    lockMovementX: locked,
    lockMovementY: locked,
    lockRotation: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    lockScalingFlip: true,
    hasControls: !locked,
    objectCaching: effectCaching(layer),
  });
  const sides = !layer.t.lockRatio;
  obj.setControlsVisibility({ ml: sides, mr: sides, mt: sides, mb: sides });
}

export class LayerScene {
  private readonly entries = new Map<Id, Entry>();
  private readonly ids = new WeakMap<FabricObject, Id>();
  /** Layers a gesture moved: set again from the document at the next `show`. */
  readonly dirty = new Set<Id>();
  /** The animation's frame last shown: another one sets every layer again (spans). */
  private frame: unknown = null;

  constructor(
    private readonly host: SceneHost,
    private readonly ctx: BuildContext,
    /** A picture decoded: show the document again. */
    private readonly onSettled: () => void,
  ) {}

  idOf(obj: FabricObject): Id | undefined {
    return this.ids.get(obj);
  }
  objectOf(id: Id): FabricObject | undefined {
    return this.entries.get(id)?.obj;
  }
  layerOf(id: Id): Layer | undefined {
    return this.entries.get(id)?.layer;
  }
  centreOf(id: Id): Pt | undefined {
    return this.entries.get(id)?.centre;
  }

  /** Reconciles the objects with the document; returns the ids whose object was built again or set. */
  show(doc: DrawDocument): Id[] {
    const touched: Id[] = [];
    const wanted = new Set(doc.layers.map(l => l.id));
    for (const [id, e] of this.entries)
      if (!wanted.has(id)) {
        this.host.remove(e.obj);
        this.entries.delete(id);
        touched.push(id);
      }
    const frame = this.ctx.anim?.frame ?? null;
    const reframed = frame !== this.frame;
    this.frame = frame;
    doc.layers.forEach((layer, i) => {
      const e = this.entries.get(layer.id);
      const variant = variantOf(layer, this.ctx);
      if (!e || e.stale || contentChanged(e.layer, layer) || !sameVariant(e.variant, variant)) {
        const built = buildLayer(layer, this.ctx);
        if (e) this.host.remove(e.obj);
        this.host.insertAt(i, built.obj);
        this.entries.set(layer.id, { layer, obj: built.obj, centre: built.centre, stale: false, variant });
        this.ids.set(built.obj, layer.id);
        applyState(built.obj, layer, built.centre, shownAt(this.ctx, layer));
        void built.pending?.then(
          () => this.settled(layer.id, built.obj),
          () => undefined,
        );
        touched.push(layer.id);
      } else if (e.layer !== layer || this.dirty.has(layer.id) || reframed) {
        applyState(e.obj, layer, e.centre, shownAt(this.ctx, layer));
        e.layer = layer;
        touched.push(layer.id);
      }
    });
    this.dirty.clear();
    doc.layers.forEach((l, i) => {
      const obj = this.entries.get(l.id)!.obj;
      if (this.host.getObjects()[i] !== obj) this.host.moveObjectTo(obj, i);
    });
    return touched;
  }

  private settled(id: Id, obj: FabricObject) {
    const e = this.entries.get(id);
    if (e?.obj !== obj) return;
    e.stale = true;
    this.onSettled();
  }
}
