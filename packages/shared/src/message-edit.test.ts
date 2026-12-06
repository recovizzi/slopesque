import { describe, expect, it } from 'vitest';
import {
  DOC_EDIT_WINDOW,
  EDIT_WINDOW,
  LONGEST_EDIT,
  docSaveCheck,
  editCheck,
  type EditableMessage,
} from './message-edit.js';

const at = 1_000_000;
const mine: EditableMessage = { from: 'lea', kind: 'text', at };

describe('editCheck', () => {
  it('lets the author edit a text for 5 minutes after it was sent', () => {
    expect(EDIT_WINDOW).toBe(5 * 60_000);
    expect(editCheck(mine, 'lea', at)).toBe('ok');
    expect(editCheck(mine, 'lea', at + EDIT_WINDOW - 1000)).toBe('ok'); // 4 min 59 s
    expect(editCheck(mine, 'lea', at + EDIT_WINDOW - 1)).toBe('ok');
  });
  it('refuses at 5 minutes exactly, and after', () => {
    expect(editCheck(mine, 'lea', at + EDIT_WINDOW)).toBe('late');
    expect(editCheck(mine, 'lea', at + 60 * 60_000)).toBe('late');
  });
  it('refuses another player, and the room', () => {
    expect(editCheck(mine, 'hugo', at)).toBe('not-mine');
    expect(editCheck({ ...mine, from: null }, 'lea', at)).toBe('not-mine');
    expect(editCheck({ ...mine, from: null }, '', at)).toBe('not-mine');
  });
  it('edits a picture with or without a text; never a picture removed, a vote, a poll, a credit or a room line', () => {
    expect(editCheck({ ...mine, kind: 'media' }, 'lea', at)).toBe('ok');
    for (const kind of ['removed', 'vote', 'poll', 'credit', 'system'] as const)
      expect(editCheck({ ...mine, kind }, 'lea', at)).toBe('kind');
  });
  it('a clock behind (a message from the future) still counts as within the window', () => {
    expect(editCheck(mine, 'lea', at - 5000)).toBe('ok');
  });
});

describe('a document (add-richtext-app)', () => {
  const docMsg: EditableMessage = { from: 'lea', kind: 'doc', at };
  it('can be edited for 15 minutes after it was sent', () => {
    expect(DOC_EDIT_WINDOW).toBe(15 * 60_000);
    expect(editCheck(docMsg, 'lea', at + DOC_EDIT_WINDOW - 1)).toBe('ok');
    expect(editCheck(docMsg, 'lea', at + DOC_EDIT_WINDOW)).toBe('late');
    expect(editCheck(docMsg, 'tom', at)).toBe('not-mine');
  });
  it('is saved within 15 minutes of its opening, even after its first 15', () => {
    const opened = at + 14 * 60_000;
    expect(docSaveCheck(docMsg, 'lea', opened + DOC_EDIT_WINDOW - 1, opened)).toBe('ok');
    expect(docSaveCheck(docMsg, 'lea', opened + DOC_EDIT_WINDOW, opened)).toBe('late');
    expect(docSaveCheck(docMsg, 'lea', at + 20 * 60_000, null)).toBe('late');
    expect(docSaveCheck(mine, 'lea', at + 6 * 60_000, at + 4 * 60_000)).toBe('late'); // a text: no opening
    expect(LONGEST_EDIT).toBe(30 * 60_000);
  });
});
