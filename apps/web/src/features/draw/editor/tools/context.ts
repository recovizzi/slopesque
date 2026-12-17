// What a pointer tool may reach of its editor (types.ts, `ToolContext`): made from the editor's store and its engine
// each time a tool becomes active (DrawEditor), and by the tools' tests from a store and a fake engine.
import { rememberReapply, scoped } from '../anim/reapply';
import { showPreview } from '../engine/channels';
import type { DrawEngine } from '../engine/types';
import { writeNewRich, writesRich } from '../rich/session';
import { snapAt } from '../snapping';
import { frameDoc, frameIndexOf } from '../store/levels';
import type { EditorStore } from '../store/state';
import { optionsOf } from './options';
import type { ToolContext, ToolDef } from './types';

export function toolContext<O extends object>(store: EditorStore, def: ToolDef<O>, engine: DrawEngine): ToolContext<O> {
  const state = () => store.getState();
  return {
    profile: state().profile,
    doc: () => frameDoc(state()),
    options: () => optionsOf(state(), def),
    selection: () => state().selection,
    apply: (next, o) => state().apply(next, o),
    refuseFull(adding) {
      const limit = state().profile.limits.layers;
      const count = frameDoc(state()).layers.length;
      if (count < limit) return false;
      state().apply({ ok: false, refusal: { kind: 'layers', limit, count } }, { adding });
      return true;
    },
    preview: p => showPreview(engine, 'tool', p),
    snap: (p, free) => snapAt(store, p, free),
    view: engine.view,
    endGesture: () => state().endGesture(),
    hit: p => engine.hit(p),
    sample: p => engine.sample(p),
    stroke: () => state().stroke,
    chooseStroke: stroke => state().set({ stroke }),
    write: l => engine.write(l),
    writesRich: () => writesRich(state()),
    writeRich: (layer, start) => writeNewRich(store, layer, start),
    frames: () => scoped(store),
    frame: () => frameIndexOf(state()),
    remember: r => rememberReapply(store, r),
  };
}
