// The editor's keyboard (keys.ts says what a key does, commands.ts does it): one key pressed on the editor's root — the
// host's Ctrl+S, the space that pans, the active tool's own keys, then the shortcuts — without React, so a test drives it
// from a store and a fake engine. Escape goes in order: an open menu or popover takes it alone; else it ends
// « Déplacer toute l'évolution » (taken), else it deselects (taken: the panel stays), else it leaves a composition
// (taken), else it goes on to the panel. While a rich text is written (rich/), only the view's keys, Annuler and
// Rétablir act, and Escape ends the writing (an open menu of its bar first); Entrée on a chosen rich layer opens its writing.
import { idle, runCommand } from './commands';
import { commandFor, editorOwnsKey, entersControl, savesWork, spacePans } from './keys';
import type { Command, KeyLike } from './keymap';
import { escapeLeaves, escapeOpen } from './levels/escape';
import { endWholeMotion } from './motion/whole';
import { closeRich, openRich, writesRich } from './rich/session';
import type { EditorStore } from './store/state';
import type { PointerTool, ToolDef } from './tools/types';

/** The parts of a keyboard event the editor reads (a React or a DOM one). */
export interface EditorKeyEvent extends KeyLike {
  target: EventTarget | null;
  defaultPrevented: boolean;
  repeat: boolean;
  preventDefault(): void;
}

export interface KeyHost {
  /** The editor's root (where an open menu or popover is looked for). */
  root: HTMLElement | null;
  tools: readonly ToolDef[];
  /** The active tool's session, if any. */
  session: PointerTool | null;
  /** The host saves on Ctrl+S (absent: the key is not the editor's). */
  onSaveShortcut?(): void;
}

export function handleEditorKey(e: EditorKeyEvent, store: EditorStore, host: KeyHost): void {
  const s = store.getState();
  if (host.onSaveShortcut && !e.defaultPrevented && savesWork(e)) {
    e.preventDefault(); // never the browser's « save the page »
    if (!e.repeat) host.onSaveShortcut();
    return;
  }
  if (!editorOwnsKey(e, s.engine?.editing() ?? false)) return;
  if (spacePans(e)) {
    e.preventDefault();
    if (!e.repeat) s.engine?.space(true);
    return;
  }
  if (host.session?.key?.(e)) return void e.preventDefault();
  const c = !entersControl(e) && commandFor(e, host.tools);
  if (s.writingRich) return void (c && richKey(c, store, host.root) && e.preventDefault());
  if (opensRich(e, store)) return void e.preventDefault();
  if (!c || idle(c, store)) return;
  if (c.kind === 'deselect' && escapeOpen(host.root)) return;
  if (c.kind === 'deselect' && endWholeMotion(store)) return void e.preventDefault();
  if (c.kind === 'deselect' && escapeLeaves(store, host.root)) return void e.preventDefault();
  if (c.kind === 'deselect') {
    const now = store.getState();
    host.session?.cancel?.();
    if (now.selection.length || now.notice || now.stroke) e.preventDefault();
  } else e.preventDefault();
  runCommand(c, store);
}

/** What the view's keys, Annuler and Rétablir do while a rich text is written (Escape: its end, unless a menu of its
 *  bar is open: Escape is the menu's); true when taken. */
function richKey(c: Command, store: EditorStore, root: HTMLElement | null): boolean {
  if (c.kind === 'deselect') return !escapeOpen(root) && (closeRich(store), true);
  if (!WHILE_WRITING.has(c.kind)) return false;
  runCommand(c, store);
  return true;
}
const WHILE_WRITING: ReadonlySet<Command['kind']> = new Set(['undo', 'redo', 'zoom', 'fit', 'actual', 'help']);

/** Entrée on one chosen rich layer: its writing opens. */
function opensRich(e: EditorKeyEvent, store: EditorStore): boolean {
  const s = store.getState();
  const plainEnter = e.key === 'Enter' && !(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey);
  return (
    plainEnter && !entersControl(e) && writesRich(s) && s.selection.length === 1 && openRich(store, s.selection[0])
  );
}
