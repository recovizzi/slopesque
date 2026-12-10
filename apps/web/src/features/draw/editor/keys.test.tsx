// @vitest-environment happy-dom
// The editor's shortcuts: only while the editor has the key (never in a field, a window, a menu, nor while a text is
// written), and what each key does.
import { FULL_PROFILE, type EditorProfile } from '@slopesque/draw';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, test } from 'vitest';
import { commandFor, editorOwnsKey, savesWork, spacePans } from './keys';
import { NUDGE_FAR, type KeyLike } from './keymap';
import { toolsFor } from './tools/registry';

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

/** The element marked `data-at` in this tree. */
const inside = (tree: ReactNode) => render(tree).container.querySelector('[data-at]');

describe('the focus rule', () => {
  test('the editor’s root and its buttons own the keys', () => {
    expect(editorOwnsKey({ target: inside(<div tabIndex={0} data-at />), defaultPrevented: false }, false)).toBe(true);
    expect(editorOwnsKey({ target: inside(<button data-at />), defaultPrevented: false }, false)).toBe(true);
  });

  test('a field, a window, a menu, a key already taken or a text being written do not', () => {
    for (const tree of [
      <input data-at />,
      <textarea data-at />,
      <div contentEditable suppressContentEditableWarning>
        <b data-at />
      </div>,
      <div role="dialog">
        <button data-at />
      </div>,
      <div role="menu">
        <button data-at />
      </div>,
      <div className="modal">
        <span data-at />
      </div>,
    ])
      expect(editorOwnsKey({ target: inside(tree), defaultPrevented: false }, false)).toBe(false);
    const root = inside(<div data-at />);
    expect(editorOwnsKey({ target: root, defaultPrevented: true }, false)).toBe(false);
    expect(editorOwnsKey({ target: root, defaultPrevented: false }, true)).toBe(false);
  });

  test('Space pans, except on a button', () => {
    expect(spacePans({ ...key(' '), target: inside(<div data-at />) })).toBe(true);
    expect(
      spacePans({
        ...key(' '),
        target: inside(
          <button>
            <i data-at />
          </button>,
        ),
      }),
    ).toBe(false);
  });
});

describe('what a key does', () => {
  const tools = toolsFor(FULL_PROFILE);

  test('the editor’s commands', () => {
    expect(commandFor(key('z', { ctrlKey: true }), tools)).toEqual({ kind: 'undo' });
    expect(commandFor(key('Z', { ctrlKey: true, shiftKey: true }), tools)).toEqual({ kind: 'redo' });
    expect(commandFor(key('y', { metaKey: true }), tools)).toEqual({ kind: 'redo' });
    expect(commandFor(key('d', { ctrlKey: true }), tools)).toEqual({ kind: 'duplicate' });
    expect(commandFor(key('0', { ctrlKey: true }), tools)).toEqual({ kind: 'fit' });
    expect(commandFor(key('1', { ctrlKey: true }), tools)).toEqual({ kind: 'actual' });
    expect(commandFor(key('g', { ctrlKey: true }), tools)).toEqual({ kind: 'layers', command: 'compose' });
    expect(commandFor(key('Delete'), tools)).toEqual({ kind: 'delete' });
    expect(commandFor(key('Backspace'), tools)).toEqual({ kind: 'delete' });
    expect(commandFor(key('Escape'), tools)).toEqual({ kind: 'deselect' });
    expect(commandFor(key('x'), tools)).toEqual({ kind: 'swap' });
    expect(commandFor(key('d'), tools)).toEqual({ kind: 'blackWhite' });
    expect(commandFor(key('?', { shiftKey: true }), tools)).toEqual({ kind: 'help' });
    expect(commandFor(key('+'), tools)).toMatchObject({ kind: 'zoom' });
  });

  test('the arrows nudge, Maj further', () => {
    expect(commandFor(key('ArrowLeft'), tools)).toEqual({ kind: 'nudge', dx: -1, dy: 0 });
    expect(commandFor(key('ArrowDown', { shiftKey: true }), tools)).toEqual({ kind: 'nudge', dx: 0, dy: NUDGE_FAR });
  });

  test('a letter chooses a tool of the profile, with its options', () => {
    expect(commandFor(key('v'), tools)).toEqual({ kind: 'tool', tool: 'select', options: undefined });
    expect(commandFor(key('R'), tools)).toEqual({ kind: 'tool', tool: 'shapes', options: { shape: 'rect' } });
    expect(commandFor(key('L', { shiftKey: true }), tools)).toEqual({
      kind: 'tool',
      tool: 'shapes',
      options: { shape: 'arrow' },
    });
    const selectOnly: EditorProfile = { ...FULL_PROFILE, tools: ['select'] };
    expect(commandFor(key('r'), toolsFor(selectOnly))).toBeNull();
  });

  test('other keys and Alt combinations go on', () => {
    expect(commandFor(key('q'), tools)).toBeNull();
    expect(commandFor(key('z', { ctrlKey: true, altKey: true }), tools)).toBeNull();
    expect(commandFor(key('v', { altKey: true }), tools)).toBeNull();
  });

  test('Ctrl+S and Cmd+S save (the host’s), no other S', () => {
    expect(savesWork(key('s', { ctrlKey: true }))).toBe(true);
    expect(savesWork(key('S', { metaKey: true }))).toBe(true);
    expect(savesWork(key('s'))).toBe(false);
    expect(savesWork(key('s', { ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(savesWork(key('s', { ctrlKey: true, altKey: true }))).toBe(false);
    expect(commandFor(key('s', { ctrlKey: true }), tools)).toBeNull(); // no command of the editor
  });
});
