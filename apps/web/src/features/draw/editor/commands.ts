// The editor's commands (its shortcuts, keys.ts, and its buttons), each one the model's operation on the document,
// or a change of the view or of the editor's state. The grid and the help only when the profile has them.
import { swapColours, toggleBlackWhite, translateLayers } from '@slopesque/draw';
import { runFrameCommand } from './anim/actions';
import type { Command } from './keymap';
import { duplicateChosen, removeChosen, runLayerCommand } from './layers/actions';
import type { EditorStore } from './store/state';
import { deleteChosenNode } from './tools/points';
import { deleteChosenStroke } from './tools/ink-pick';
import { nextGrid } from './overlay/grid';
import { frameDoc } from './store/levels';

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
      if (sel.length) removeChosen(store, sel);
      return;
    case 'duplicate':
      if (sel.length) duplicateChosen(store, sel);
      return;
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
