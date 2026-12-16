// The structure's Annuler / Rétablir (openspec add-book-app, book-app « Structure du livre », « Poser les sons sur les
// pages »): the buttons of the page list, and the keys where the structure is changed — the page list and the Sons
// tab —: Ctrl+Z undoes its last step (pages or sounds), Ctrl+Y and Ctrl+Maj+Z do it again. In a field being typed in,
// the keys stay the field's; on the page, the editor's (each page has its own history).
import type { KeyboardEvent } from 'react';
import { IconButton } from '../../../../design';
import { redoStructure, undoStructure } from '../session/history';
import type { Live } from '../session/live';
import { useStudio } from '../session/state';

export function StructureHistory({ live }: { live: Live }) {
  const undo = useStudio(s => s.undo.length > 0);
  const redo = useStudio(s => s.redo.length > 0);
  return (
    <>
      <IconButton icon="undo" label="Annuler (pages)" tip disabled={!undo} onClick={() => void undoStructure(live)} />
      <IconButton icon="redo" label="Rétablir (pages)" tip disabled={!redo} onClick={() => void redoStructure(live)} />
    </>
  );
}

/** Whether the key comes from a place that types (a field, a text being written). */
const typing = (t: EventTarget) =>
  t instanceof HTMLElement &&
  (t.isContentEditable ||
    t.tagName === 'TEXTAREA' ||
    (t instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(t.type)));

/** The keys of the structure's history, for the element that holds a place where it is changed (its onKeyDown). */
export function structureKeys(live: Live) {
  return (e: KeyboardEvent<HTMLElement>) => {
    if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.altKey || typing(e.target)) return;
    const key = e.key.toLowerCase();
    const redo = key === 'y' || (key === 'z' && e.shiftKey);
    if (key !== 'z' && !redo) return;
    e.preventDefault();
    if (!live.s.getState().writable) return;
    void (redo ? redoStructure(live) : undoStructure(live));
  };
}
