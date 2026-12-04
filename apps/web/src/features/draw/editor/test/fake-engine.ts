// A DrawEngine without a canvas (Fabric needs a real 2D context): it records what the editor asks of it and lets a
// test play the canvas' events.
import type { DrawDocument, Id, TextLayer } from '@slopesque/draw';
import type { DrawEngine, DrawRenderer, EngineEvents, EngineMode, Preview } from '../engine/types';
import type { FabricKit } from '../fabric';

export class FakeEngine implements DrawEngine {
  shown: DrawDocument | null = null;
  selected: readonly Id[] = [];
  current: EngineMode | null = null;
  previews: (Preview | null)[] = [];
  mounted = false;
  disposed = false;
  zoomed: number[] = [];
  /** The texts the editor asked to write (the test ends a writing with `emit(l => l.written?.(…))`). */
  writes: TextLayer[] = [];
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
  theme() {}
  show(doc: DrawDocument) {
    this.shown = doc;
  }
  mode(m: EngineMode) {
    this.current = m;
  }
  select(ids: readonly Id[]) {
    this.selected = ids;
  }
  preview(p: Preview | null) {
    this.previews.push(p);
  }
  space() {}
  snapper() {}
  hit() {
    return null;
  }
  sample() {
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

/** A kit whose engines are fakes (the last one made: `engines.at(-1)`) and whose renderer gives an empty PNG. */
export function fakeKit() {
  const engines: FakeEngine[] = [];
  const stills: DrawDocument[] = [];
  const renderer: DrawRenderer = {
    still: doc => (stills.push(doc), Promise.resolve(new Blob([], { type: 'image/png' }))),
    dispose: () => {},
  };
  const kit: FabricKit = {
    renderer,
    engine: () => {
      const e = new FakeEngine();
      engines.push(e);
      return e;
    },
  };
  return { kit, engines, stills };
}
