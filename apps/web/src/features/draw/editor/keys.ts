// The editor's shortcuts (spec « Raccourcis seulement avec le focus »): they act only while the editor has the focus
// (they are read on its root, so a key typed in the chat never reaches them), never in a field of the editor (a
// layer's name, a colour's code), a window or a menu over it, a key a control already took (a toolbar's arrows), nor
// while a text is written on the canvas. `commandFor` says what a key does, from the tools of the profile and the
// editor's own commands; commands.ts does it. Ctrl+S (`savesWork`) is the host's, anywhere in the editor.
import { bindFor, type Command, type KeyLike } from './keymap';
import { toolForKey } from './tools/registry';
import type { ToolDef } from './tools/types';

/** Where typing belongs to something else than the editor. */
const ELSEWHERE =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="menu"], .modal';

/** The key belongs to the editor: its target is no field, window or menu, and no text is being written. */
export function editorOwnsKey(e: { target: EventTarget | null; defaultPrevented: boolean }, writing: boolean) {
  if (writing || e.defaultPrevented) return false;
  return !(e.target instanceof Element && e.target.closest(ELSEWHERE));
}

/** Entrée on a button presses it (it never plays the animation). */
export const entersControl = (e: KeyLike & { target: EventTarget | null }) =>
  e.key === 'Enter' && e.target instanceof Element && !!e.target.closest('button, a[href]');

/** Space pans the view, except on a button (where it presses it). */
export const spacePans = (e: KeyLike & { target: EventTarget | null }) =>
  e.key === ' ' && !(e.target instanceof Element && e.target.closest('button'));

/** Ctrl+S or Cmd+S: the host saves (DrawEditorProps.onSaveShortcut). */
export const savesWork = (e: KeyLike) =>
  (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's';

/** What a key does in the editor (null: nothing; the key goes on): its binding in the keymap, else a tool's key. */
export function commandFor(e: KeyLike, tools: readonly ToolDef[]): Command | null {
  const bound = bindFor(e);
  if (bound) return bound;
  const plainKey = !(e.ctrlKey || e.metaKey || e.altKey);
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const t = plainKey && k.length === 1 ? toolForKey(tools, k, e.shiftKey) : null;
  return t ? { kind: 'tool', tool: t.tool.id, options: t.key.options } : null;
}
