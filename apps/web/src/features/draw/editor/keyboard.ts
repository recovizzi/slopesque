// The editor's keyboard (keys.ts says what a key does, commands.ts does it): one key pressed on the editor's root — the
// host's Ctrl+S, the space that pans, the active tool's own keys, then the shortcuts — without React, so a test drives it
// from a store and a fake engine. Escape goes in order: an open menu or popover takes it alone; else it ends
// « Déplacer toute l'évolution » (taken), else it deselects (taken: the panel stays), else it leaves a composition
// (taken), else it goes on to the panel.
import { idle, runCommand } from './commands';
import { commandFor, editorOwnsKey, entersControl, savesWork, spacePans } from './keys';
import type { KeyLike } from './keymap';
import { escapeLeaves, escapeOpen } from './levels/escape';
import { endWholeMotion } from './motion/whole';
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
