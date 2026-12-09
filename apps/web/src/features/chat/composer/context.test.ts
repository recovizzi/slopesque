// The chat's field state (context.tsx): answering and editing exclude each other, the edit's text and picture change
// only while editing, a cancel ends the edit else the reply, a message sent ends the reply, a window opens and closes.
import type { MessageView } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { composerReducer, IDLE, type ComposerAction, type ComposerState } from './context';

const msg = (id: number, text: string) =>
  ({ id, from: 'lea', kind: 'text', text, at: 0, reply: null, reactions: {} }) as MessageView;
const run = (...actions: ComposerAction[]): ComposerState => actions.reduce(composerReducer, IDLE);

describe('composerReducer', () => {
  test('a reply ends the edit, an edit ends the reply', () => {
    const edited = run({ type: 'reply', m: msg(1, 'a') }, { type: 'edit', m: msg(2, 'mine') });
    expect(edited).toEqual({ replyTo: null, edit: { id: 2, text: 'mine' }, window: null });
    expect(run({ type: 'edit', m: msg(2, 'mine') }, { type: 'reply', m: msg(1, 'a') })).toEqual({
      replyTo: msg(1, 'a'),
      edit: null,
      window: null,
    });
  });

  test("the edit's text and picture change while editing only", () => {
    expect(run({ type: 'rewrite', text: 'x' }, { type: 'take-off', removed: true })).toBe(IDLE);
    expect(
      run({ type: 'edit', m: msg(2, 'mine') }, { type: 'rewrite', text: 'new' }, { type: 'take-off', removed: true })
        .edit,
    ).toEqual({ id: 2, text: 'new', removeMedia: true });
  });

  test('cancel ends the edit, else the reply; a message sent ends the reply', () => {
    expect(run({ type: 'edit', m: msg(2, 'mine') }, { type: 'cancel' })).toEqual(IDLE);
    expect(run({ type: 'reply', m: msg(1, 'a') }, { type: 'cancel' })).toEqual(IDLE);
    expect(run({ type: 'reply', m: msg(1, 'a') }, { type: 'answered' })).toEqual(IDLE);
    expect(run({ type: 'edit', m: msg(2, 'mine') }, { type: 'answered' }).edit).toEqual({ id: 2, text: 'mine' });
  });

  test('a window opened, then closed, leaves the field as it was', () => {
    const credit = { kind: 'credit', to: null } as const;
    const opened = run({ type: 'reply', m: msg(1, 'a') }, { type: 'window', window: credit });
    expect(opened).toMatchObject({ window: credit, replyTo: msg(1, 'a') });
    expect(composerReducer(opened, { type: 'window', window: null }).window).toBeNull();
  });
});
