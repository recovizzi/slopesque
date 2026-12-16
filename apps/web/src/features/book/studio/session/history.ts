// The structure's history in the studio (openspec add-book-app, book-app « Structure du livre », « Poser les sons sur
// les pages »; spec F-065, F-069d, F-172, F-175): its own, in memory, apart from each page's (the editor's). A step is
// a page inserted, copied, removed or moved (structure.ts), a change of the sounds — a sound imported, replaced,
// renamed, deleted, placed on a page or taken off it, the crossfade, the volumes, the page-turn noise —, or of the
// binding (binding.ts); the changes of one setting in a row (a slider moved) make one step. Undoing a change of the
// structure opens again the page that was open before it; undoing a change of the sounds or of the binding leaves the
// page open where it is (mounted again when the step gives it back another content).
import { repairSound, type Book, type SoundPlan } from '@slopesque/book';
import { loadPage } from './pages';
import { indexOf, type PageSlot, type StructureStep, type StudioState } from './state';
import type { Session } from './structure';

/** The steps kept. */
export const STRUCTURE_STEPS = 50;
/** Two changes of one setting at most this far apart (ms) make one step. */
export const MERGE_MS = 1000;

/** Each page read (null: one does not read back). */
export async function slotsOf(x: Session, ids: readonly string[]): Promise<PageSlot[] | null> {
  const out: PageSlot[] = [];
  for (const id of ids) {
    const slot = await loadPage(x, id);
    if (!slot) return null;
    out.push(slot);
  }
  return out;
}

/** The page open after a change: the one asked, the one open if still there, else the one now at its place. */
export function openAfter(before: Book, after: Book, current: string, open?: string): string {
  if (open && after.pages.some(p => p.id === open)) return open;
  if (after.pages.some(p => p.id === current)) return current;
  const at = Math.min(Math.max(0, indexOf(before, current)), after.pages.length - 1);
  return after.pages[at].id;
}

/** The history with a step to go back to the state `st` (`back`: the pages the change takes away; `current`: null for
 *  a change of the sounds), the steps undone forgotten. */
export function pushed(
  st: StudioState,
  back: readonly PageSlot[],
  current: string | null,
  merge: StructureStep['merge'] = null,
): Pick<StudioState, 'undo' | 'redo'> {
  const step: StructureStep = {
    pages: st.book.pages,
    slots: back,
    sound: st.book.sound,
    binding: st.book.binding,
    current,
    merge,
  };
  return { undo: [...st.undo, step].slice(-STRUCTURE_STEPS), redo: [] };
}

/** The sounds' plan changed to `sound`, one step of the history; `merge`: the setting it changes (a slider's), whose
 *  changes in a row make one step. False when nothing changed. */
export function changeSounds(x: Session, sound: SoundPlan, merge?: string): boolean {
  const st = x.s.getState();
  if (sound === st.book.sound) return false;
  const mark = merge === undefined ? null : { key: merge, at: Date.now() };
  const last = st.undo.at(-1);
  // the same setting changed again, nothing undone meanwhile: the step it opened still goes back to before them all
  const again = mark && !st.redo.length && last?.merge?.key === mark.key && mark.at - last.merge.at <= MERGE_MS;
  st.set({
    book: { ...st.book, sound },
    bookDirty: true,
    ...(again ? { undo: [...st.undo.slice(0, -1), { ...last, merge: mark }] } : pushed(st, [], null, mark)),
  });
  x.saver.touch();
  return true;
}

/** Back (or forward again) one step: the pages it takes away, and those it gives another content, read first (to go
 *  forward again). */
async function swap(x: Session, from: 'undo' | 'redo') {
  const st = x.s.getState();
  const step = st[from].at(-1);
  if (!step) return false;
  const ids = new Set(step.pages.map(p => p.id));
  const brought = new Set(step.slots.map(s => s.page.id));
  const back = await slotsOf(
    x,
    st.book.pages.filter(p => !ids.has(p.id) || brought.has(p.id)).map(p => p.id),
  );
  const now = x.s.getState();
  if (!back || now.book !== st.book || now[from] !== st[from]) return false;
  const book: Book = {
    ...now.book,
    pages: [...step.pages],
    sound: repairSound(step.sound, ids),
    binding: step.binding,
  };
  const other: StructureStep = {
    pages: now.book.pages,
    slots: back,
    sound: now.book.sound,
    binding: now.book.binding,
    current: step.current === null ? null : now.current,
    merge: null,
  };
  const removed = now.book.pages.filter(p => !ids.has(p.id)).map(p => p.id);
  const slots = new Map(now.slots);
  for (const id of removed) slots.delete(id);
  for (const s of step.slots) slots.set(s.page.id, { ...s, dirty: true });
  const current = openAfter(now.book, book, now.current, step.current ?? undefined);
  const to = from === 'undo' ? 'redo' : 'undo';
  now.set({
    book,
    slots,
    bookDirty: true,
    current,
    [from]: now[from].slice(0, -1),
    [to]: [...now[to], other],
    ...(current !== now.current && { selection: [] }),
    // the page open given another content: its editor mounted again on it
    ...(current === now.current && brought.has(current) && { generation: now.generation + 1 }),
  });
  for (const id of removed) x.saver.drop(id);
  x.saver.touch();
  return true;
}
export const undoStructure = (x: Session) => swap(x, 'undo');
export const redoStructure = (x: Session) => swap(x, 'redo');
