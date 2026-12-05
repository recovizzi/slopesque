// The editor's shortcuts (spec « Raccourcis seulement avec le focus »): they act only while the editor has the focus
// (they are read on its root, so a key typed in the chat never reaches them), never in a field of the editor (a
// layer's name, a colour's code), a window or a menu over it, a key a control already took (a toolbar's arrows), nor
// while a text is written on the canvas. `commandFor` says what a key does, from the tools of the profile and the
// editor's own commands; commands.ts does it. Ctrl+S (`savesWork`) is the host's, anywhere in the editor.
import type { ToolId } from '@slopesque/draw';
import type { FrameCommand } from './anim/actions';
import type { LayerCommand } from './layers/actions';
import { toolForKey } from './tools/registry';
import type { ToolDef } from './tools/types';

export type Command =
  | { kind: 'undo' | 'redo' | 'duplicate' | 'delete' | 'deselect' | 'fit' | 'actual' | 'grid' | 'help' }
  | { kind: 'swap' | 'blackWhite' }
  | { kind: 'zoom'; factor: number }
  | { kind: 'nudge'; dx: number; dy: number }
  | { kind: 'tool'; tool: ToolId; options: object | undefined }
  | { kind: 'layers'; command: LayerCommand }
  | { kind: 'frames'; command: FrameCommand };

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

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

/** The animation's keys (Maj allowed: « . » is Maj + ; on a French keyboard). */
const FRAME_KEYS: Record<string, FrameCommand> = {
  Enter: 'play',
  ',': 'prev',
  '.': 'next',
  Home: 'first',
  End: 'last',
};

/** Space pans the view, except on a button (where it presses it). */
export const spacePans = (e: KeyLike & { target: EventTarget | null }) =>
  e.key === ' ' && !(e.target instanceof Element && e.target.closest('button'));

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** Maj + arrow: this many px. */
export const NUDGE_FAR = 10;
const ZOOM_KEY = 1.25;

/** Ctrl+S or Cmd+S: the host saves (DrawEditorProps.onSaveShortcut). */
export const savesWork = (e: KeyLike) =>
  (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's';

/** What a key does in the editor (null: nothing; the key goes on). */
export function commandFor(e: KeyLike, tools: readonly ToolDef[]): Command | null {
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (mod) {
    if (e.altKey) return null;
    if (k === 'z') return { kind: e.shiftKey ? 'redo' : 'undo' };
    if (k === 'y') return { kind: 'redo' };
    if (k === 'd') return { kind: 'duplicate' };
    if (k === '0') return { kind: 'fit' };
    if (k === '1') return { kind: 'actual' };
    if (k === "'") return { kind: 'grid' };
    if (k === 'e') return { kind: 'layers', command: 'mix' };
    return null;
  }
  if (e.altKey)
    return k === 'ArrowUp' || k === 'ArrowDown'
      ? { kind: 'layers', command: k === 'ArrowUp' ? 'raise' : 'lower' }
      : null;
  if (k === 'F2') return { kind: 'layers', command: 'rename' };
  const frames = FRAME_KEYS[k];
  if (frames) return { kind: 'frames', command: frames };
  const arrow = ARROWS[k];
  if (arrow) {
    const n = e.shiftKey ? NUDGE_FAR : 1;
    return { kind: 'nudge', dx: arrow[0] * n, dy: arrow[1] * n };
  }
  if (k === 'Delete' || k === 'Backspace') return { kind: 'delete' };
  if (k === 'Escape') return { kind: 'deselect' };
  if (k === '?' || k === 'F1') return { kind: 'help' };
  if (k === '+' || k === '=') return { kind: 'zoom', factor: ZOOM_KEY };
  if (k === '-') return { kind: 'zoom', factor: 1 / ZOOM_KEY };
  if (k === 'x' && !e.shiftKey) return { kind: 'swap' };
  if (k === 'd' && !e.shiftKey) return { kind: 'blackWhite' };
  const t = k.length === 1 ? toolForKey(tools, k, e.shiftKey) : null;
  return t ? { kind: 'tool', tool: t.tool.id, options: t.key.options } : null;
}
