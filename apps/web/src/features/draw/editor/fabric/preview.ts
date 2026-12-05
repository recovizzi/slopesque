// What a tool previews on the canvas (engine/types.ts `Preview`): layers being drawn — built like the document's
// (build.ts), neither chosen nor found, above the layers —, guides, marks and an evolving layer's way, painted over
// the board by the engine (painting.ts). The pen's nodes are the points mode's (points.ts).
import type { Canvas, FabricObject } from 'fabric';
import type { Guide } from '@slopesque/draw';
import type { MotionPreview, Preview, PreviewMark } from '../engine/types';
import { buildLayer, type BuildContext } from './build';
import { place } from './place';

export class PreviewLayers {
  private objects: FabricObject[] = [];
  guides: readonly Guide[] = [];
  marks: readonly PreviewMark[] = [];
  motion: MotionPreview | null = null;

  constructor(
    private readonly canvas: Canvas,
    private readonly ctx: BuildContext,
  ) {}

  /** The preview shown in place of the last one (null: none). */
  show(p: Preview | null) {
    this.canvas.remove(...this.objects);
    this.objects = (p?.layers ?? []).map(l => {
      const b = buildLayer(l, this.ctx);
      place(b.obj, l.t, b.centre);
      b.obj.set({ selectable: false, evented: false, opacity: l.opacity, objectCaching: false });
      return b.obj;
    });
    if (this.objects.length) this.canvas.add(...this.objects);
    this.guides = p?.guides ?? [];
    this.marks = p?.marks ?? [];
    this.motion = p?.motion ?? null;
  }

  /** The preview's objects back above the layers (the scene reconciled under them). */
  raise() {
    for (const o of this.objects) this.canvas.bringObjectToFront(o);
  }
}
