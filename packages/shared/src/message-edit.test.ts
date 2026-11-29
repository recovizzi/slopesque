import { describe, expect, it } from 'vitest';
import { EDIT_WINDOW, editCheck } from './message-edit.js';

const at = 1_000_000;
const mine = { from: 'lea', kind: 'text', text: 'on jou ?', at };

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
  it('edits a picture’s text only when it has one; never a vote, a poll, a credit or a room line', () => {
    expect(editCheck({ ...mine, kind: 'media' }, 'lea', at)).toBe('ok');
    expect(editCheck({ ...mine, kind: 'media', text: '' }, 'lea', at)).toBe('kind');
    for (const kind of ['vote', 'poll', 'credit', 'system'])
      expect(editCheck({ ...mine, kind }, 'lea', at)).toBe('kind');
  });
  it('a clock behind (a message from the future) still counts as within the window', () => {
    expect(editCheck(mine, 'lea', at - 5000)).toBe('ok');
  });
});
