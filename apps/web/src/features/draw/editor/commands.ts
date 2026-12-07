// The editor's commands (its shortcuts, keys.ts, and its buttons), each one the model's operation on the document,
// or a change of the view or of the editor's state. The grid and the help only when the profile has them.
import {
  duplicateLayers,
  removeLayers,
  setView,
  swapColours,
  toggleBlackWhite,
  translateLayers,
  type DrawDocument,
} from '@slopesque/draw';
import { runFrameCommand } from './anim/actions';
import type { Command } from './keymap';
import { runLayerCommand } from './layers/actions';
import type { EditorStore } from './store/store';
import { deleteChosenNode } from './tools/points';
import { deleteChosenStroke } from './tools/ink-pick';
import { frameDoc } from './store/levels';

const GRIDS = ['off', 'hidden', 'visible'] as const;

/** The grid's next setting: none → invisible (snapping) → visible → none. */
export const nextGrid = (doc: DrawDocument) =>
  setView(doc, { grid: GRIDS[(GRIDS.indexOf(doc.view.grid) + 1) % GRIDS.length] });

/** A command the editor has nothing to do with now: the animation's keys in a still document (the key goes on). */
export const idle = (c: Command, store: EditorStore) => c.kind === 'frames' && store.getState().frame === null;

export function runCommand(c: Command, store: EditorStore) {
  const s = store.getState();
  const doc = frameDoc(s);
  const sel = s.selection;
  switch (c.kind) {
    case 'undo':
      return s.undo();
    case 'redo':
      return s.redo();
    case 'delete':
      if (s.tool === 'points' && deleteChosenNode(store)) return;
      if (deleteChosenStroke(store)) return;
      if (sel.length) s.apply(removeLayers(doc, sel), { select: [] });
      return;
    case 'duplicate': {
      if (!sel.length) return;
      const r = duplicateLayers(doc, sel, s.profile);
      s.apply(r, r.ok ? { select: r.ids } : { adding: doc.layers.find(l => l.id === sel[0])?.kind });
      return;
    }
    case 'nudge':
      if (sel.length) s.apply(translateLayers(doc, sel, c.dx, c.dy), { gesture: `nudge:${sel.join(',')}` });
      return;
    case 'deselect':
      s.select([]);
      return s.set({ notice: null, stroke: null });
    case 'fit':
      return s.engine?.view.fit();
    case 'actual':
      return s.engine?.view.actual();
    case 'zoom':
      return s.engine?.view.zoomBy(c.factor);
    case 'grid':
      if (s.profile.grid) s.apply(nextGrid(doc));
      return;
    case 'help':
      if (s.profile.help) s.set({ help: true });
      return;
    case 'swap':
      return void s.apply(swapColours(doc));
    case 'blackWhite':
      return void s.apply(toggleBlackWhite(doc));
    case 'layers':
      return runLayerCommand(c.command, store);
    case 'frames':
      return void runFrameCommand(store, c.command);
    case 'tool':
      if (c.options) s.setOptions(c.tool, c.options);
      return s.setTool(c.tool);
  }
}
