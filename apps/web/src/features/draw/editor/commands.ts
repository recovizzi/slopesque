// The editor's commands (its shortcuts, keys.ts, and its buttons), each one the model's operation on the document,
// or a change of the view or of the editor's state. The grid and the help only when the profile has them. An arrow
// moves by the profile's step (Maj: its far step; Dessin: 1 and 10 px).
import { swapColours, toggleBlackWhite, translateLayers } from '@slopesque/draw';
import { runFrameCommand } from './anim/actions';
import { redoNow, undoNow } from './history';
import { NUDGE_FAR, type Command } from './keymap';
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
      return undoNow(store);
    case 'redo':
      return redoNow(store);
    case 'delete':
      if (s.tool === 'points' && deleteChosenNode(store)) return;
      if (deleteChosenStroke(store)) return;
      if (sel.length) removeChosen(store, sel);
      return;
    case 'duplicate':
      if (sel.length) duplicateChosen(store, sel);
      return;
    case 'nudge': {
      if (!sel.length) return;
      const { step, far } = s.profile.nudge;
      const k = Math.max(Math.abs(c.dx), Math.abs(c.dy)) >= NUDGE_FAR ? far / NUDGE_FAR : step;
      s.apply(translateLayers(doc, sel, c.dx * k, c.dy * k), { gesture: `nudge:${sel.join(',')}` });
      return;
    }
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
