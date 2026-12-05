// Test helpers for the pointer tools: a tool's session on a store and a fake engine (what the editor gives it), and
// the gestures played on it.
import type { DrawDocument, EditorProfile, Id, Pt, Rgba } from '@slopesque/draw';
import type { EnginePointer } from '../engine/types';
import { rootDoc } from '../store/levels';
import { toolContext } from '../tools/context';
import type { PointerTool, ToolDef } from '../tools/types';
import { storeOf } from './docs';
import { FakeEngine } from './fake-engine';

export interface Bench {
  store: ReturnType<typeof storeOf>;
  engine: FakeEngine;
  session: PointerTool;
  doc(): DrawDocument;
  /** A press, the moves, a release (Maj, Alt as given). */
  drag(points: readonly Pt[], keys?: { shift?: boolean; alt?: boolean }): void;
}

export interface BenchOptions {
  profile?: EditorProfile;
  /** What the engine finds under a point, and the colour it shows there. */
  hit?: (p: Pt) => Id | null;
  sample?: (p: Pt) => Rgba | null;
}

export function bench<O extends object>(def: ToolDef<O>, doc: DrawDocument, o: BenchOptions = {}): Bench {
  const store = storeOf(doc, o.profile);
  store.getState().setTool(def.id);
  const engine = new FakeEngine();
  if (o.hit) engine.hit = o.hit;
  if (o.sample) engine.sample = o.sample;
  const make = def.pointer;
  if (!make) throw new Error(`${def.id}: no pointer session`);
  const session = make(toolContext(store, def, engine));
  const event = (type: EnginePointer['type'], p: Pt, k: { shift?: boolean; alt?: boolean }): EnginePointer => ({
    type,
    p,
    screen: p,
    shift: !!k.shift,
    alt: !!k.alt,
    ctrl: false,
  });
  return {
    store,
    engine,
    session,
    doc: () => rootDoc(store.getState()),
    drag(points, keys = {}) {
      session.down(event('down', points[0], keys));
      for (const p of points.slice(1)) session.move(event('move', p, keys));
      session.up(event('up', points[points.length - 1], keys));
    },
  };
}
