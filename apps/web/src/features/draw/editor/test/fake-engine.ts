// A DrawEngine without a canvas (Fabric needs a real 2D context): it records what the editor asks of it and lets a
// test play the canvas' events.
import type { Cell, DrawDocument, Id, Layer, Pt, Rect, RenderJob, Rgba, TextLayer } from '@slopesque/draw';
import type { ChosenNode, DrawEngine, EngineEvents, EngineMode, Preview, RestView } from '../engine/types';
import type { DrawRenderer, LayersRenderOptions, RecipePart } from '../engine/render-types';
import type { EngineKit } from '../engine/types';

export class FakeEngine implements DrawEngine {
  shown: DrawDocument | null = null;
  selected: readonly Id[] = [];
  node: ChosenNode | null = null;
  current: EngineMode | null = null;
  previews: (Preview | null)[] = [];
  mounted = false;
  /** The onion skin asked (each call). */
  onions: boolean[] = [];
  disposed = false;
  zoomed: number[] = [];
  /** The texts the editor asked to write (the test ends a writing with `emit(l => l.written?.(…))`). */
  writes: TextLayer[] = [];
  /** A text is being written on the canvas (a test sets it). */
  writing = false;
  private readonly listeners = new Set<EngineEvents>();

  readonly view = {
    get: () => ({ zoom: 1 }),
    zoomTo: () => {},
    zoomBy: (k: number) => void this.zoomed.push(k),
    panBy: () => {},
    fit: () => {},
    actual: () => {},
    setFrame: () => {},
  };

  mount() {
    this.mounted = true;
  }
  dispose() {
    this.disposed = true;
    return Promise.resolve();
  }
  /** How many times the engine was given its colours again (the theme or the glass's tone changed). */
  themes = 0;
  theme() {
    this.themes++;
  }
  /** How many times a document was shown. */
  shows = 0;
  show(doc: DrawDocument) {
    this.shown = doc;
    this.shows++;
  }
  onion(on: boolean) {
    this.onions.push(on);
  }
  /** The rest of the project around a composition, as last given. */
  rested: RestView | null = null;
  rest(view: RestView | null) {
    this.rested = view;
  }
  mode(m: EngineMode) {
    this.current = m;
  }
  select(ids: readonly Id[]) {
    this.selected = ids;
  }
  chooseNode(node: ChosenNode | null) {
    this.node = node;
  }
  preview(p: Preview | null) {
    this.previews.push(p);
  }
  space() {}
  snapper() {}
  /** Nothing under the pointer, no colour shown (a test may give its own). */
  hit(p: Pt): Id | null {
    void p;
    return null;
  }
  sample(p: Pt): Rgba | null {
    void p;
    return null;
  }
  editing() {
    return this.writing;
  }
  write(layer: TextLayer) {
    this.writes.push(layer);
  }
  on(events: EngineEvents) {
    this.listeners.add(events);
    return () => void this.listeners.delete(events);
  }
  /** Plays an event of the canvas. */
  emit(f: (l: EngineEvents) => void) {
    for (const l of this.listeners) f(l);
  }
}

/** A frame's pixels: 2 × 1, the frame's id in the first pixel's red (its first character's code). */
function pixelsOf(frame: string): ImageData {
  const data = new Uint8ClampedArray(8);
  data[0] = frame.charCodeAt(0);
  data[3] = data[7] = 255;
  return { data, width: 2, height: 1, colorSpace: 'srgb' } satisfies ImageData;
}

/** A renderer that gives a small PNG (its bytes say what was asked: a mix's picture gets an id of its own) and
 *  records the layers it was asked for. */
export function fakeRenderer() {
  const stills: DrawDocument[] = [];
  const rendered: { layers: readonly Layer[]; box: Rect }[] = [];
  const cells: Cell[] = [];
  const parts: { parts: readonly RecipePart[]; box: Rect }[] = [];
  const jobs: { view: DrawDocument; job: RenderJob; group: number; type: LayersRenderOptions['type'] }[] = [];
  const renderer: DrawRenderer = {
    // a strip thumbnail (a still of one frame) is never made: it would reach the strip after the test's `act`
    still: (doc, _blobs, o) => {
      stills.push(doc);
      return o.frame ? new Promise<Blob>(() => {}) : Promise.resolve(new Blob([], { type: 'image/png' }));
    },
    layers: (layers, _blobs, box) => {
      rendered.push({ layers, box });
      const blob = new Blob([JSON.stringify({ box, ids: layers.map(l => l.id) })], { type: 'image/png' });
      return Promise.resolve({ blob, w: box.w, h: box.h });
    },
    pixels: (_doc, _blobs, o) => Promise.resolve(pixelsOf(o.frame)),
    cell: (_doc, _blobs, layer, cell) => {
      cells.push(cell);
      const blob = new Blob([JSON.stringify({ layer: layer.id, stamps: cell.stamps })], { type: 'image/png' });
      return Promise.resolve({ blob, w: layer.w, h: layer.h });
    },
    parts: (ps, _blobs, box) => {
      parts.push({ parts: ps, box });
      const steps = ps.flatMap(p => p.steps.map(s => s.layer.id));
      const blob = new Blob([JSON.stringify({ box, steps, n: parts.length })], { type: 'image/png' });
      return Promise.resolve({ blob, w: box.w, h: box.h });
    },
    job: (view, job, group, _blobs, o) => {
      jobs.push({ view, job, group, type: o.type });
      const steps = job.groups[group]!.recipe.steps.map(s => s.layer.id);
      const blob = new Blob([JSON.stringify({ box: job.box, steps, n: jobs.length })], { type: 'image/png' });
      return Promise.resolve({ blob, w: job.box.w, h: job.box.h });
    },
    bitmap: (ps, _blobs, box) => (parts.push({ parts: ps, box }), Promise.reject(new Error('no bitmap in a test'))),
    dispose: () => {},
  };
  return { renderer, stills, rendered, cells, parts, jobs };
}

/** A kit whose engines are fakes (the last one made: `engines.at(-1)`) and whose renderer is `fakeRenderer`'s. */
export function fakeKit() {
  const engines: FakeEngine[] = [];
  const { renderer, stills } = fakeRenderer();
  const kit: EngineKit = {
    renderer,
    engine: () => {
      const e = new FakeEngine();
      engines.push(e);
      return e;
    },
  };
  return { kit, engines, stills };
}
