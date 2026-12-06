// @vitest-environment happy-dom
// Whose clipboard event it is: with no text chosen the browser sends Ctrl+C and Ctrl+V to the page's body, so the
// editor takes them while its focus is in it; an event inside it is its own; one for another part of the page is not.
import { afterEach, describe, expect, test } from 'vitest';
import { clipboardTarget } from './useImports';

afterEach(() => document.body.replaceChildren());

function page() {
  const root = document.createElement('div');
  root.tabIndex = 0;
  const button = document.createElement('button');
  root.append(button);
  const chat = document.createElement('input');
  document.body.append(root, chat);
  return { root, button, chat };
}

const sent = (target: EventTarget) => {
  const e = new Event('paste', { bubbles: true });
  Object.defineProperty(e, 'target', { value: target });
  return e;
};

describe('clipboardTarget', () => {
  test('sent to the body: the editor’s focused element, while it has the focus', () => {
    const { root, button, chat } = page();
    button.focus();
    expect(clipboardTarget(root, sent(document.body))).toBe(button);
    chat.focus();
    expect(clipboardTarget(root, sent(document.body))).toBeNull();
  });

  test('inside the editor: its target; elsewhere: not the editor’s', () => {
    const { root, button, chat } = page();
    expect(clipboardTarget(root, sent(button))).toBe(button);
    root.focus();
    expect(clipboardTarget(root, sent(chat))).toBeNull();
    expect(clipboardTarget(null, sent(button))).toBeNull();
  });
});
