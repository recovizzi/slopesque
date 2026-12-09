// What a message's `data` shows in its view: each kind's own fields, as kept, and nothing else (the link preview has
// its own place, a poll's answers are the viewer's to see, a document comes with its pictures).
import { describe, expect, it } from 'vitest';
import type { messages, StoredChatPoll } from '../../src/db/schema.js';
import { doc as makeDoc, p, t } from '../support/richtext-fixtures.js';
import { pollData, storedPoll } from '../../src/activities/poll/poll-view.js';
import { messageView } from '../../src/messages/message-views.js';
import { ofKind } from '../support/messages.js';

type Row = typeof messages.$inferSelect;
const row = (over: Partial<Row>): Row => ({
  id: 7,
  roomId: 'r',
  authorId: 'a',
  kind: 'text',
  text: 'hello',
  mediaId: null,
  mediaKind: null,
  gif: null,
  replyTo: null,
  data: null,
  scope: null,
  editedAt: null,
  rewrittenAt: null,
  editOpenedAt: null,
  createdAt: new Date(),
  ...over,
});
/** The kinds' own views as the server says them (the chat's polls). */
const KINDS = new Map([['poll' as const, pollData]]);
const view = (m: Row, me: string | null = null) => messageView(m, {}, null, undefined, { me, kinds: KINDS });

const mention = { id: 'b', at: 0, len: 4 };
const poll: StoredChatPoll = {
  poll: { kind: 'choices', question: 'q', choices: ['x', 'y'], pictures: [null, null] },
  author: 'a',
  secret: false,
  seconds: 300,
  deadline: Date.now() + 1000,
  min: 1,
  answers: { a: 0 },
  closed: false,
  outcome: null,
};

describe('messageView data', () => {
  it('is null without data, and a player’s text carries its mentions and participants but not its preview', () => {
    expect(view(row({})).data).toBeNull();
    const preview = {
      kind: 'card' as const,
      url: 'https://x.test',
      site: 's',
      title: 't',
      text: null,
      image: null,
      videoId: null,
    };
    const m = row({ data: { mentions: [mention], participants: ['a', 'b'], preview } });
    expect(view(m).data).toEqual({ mentions: [mention], participants: ['a', 'b'] });
    expect(view(m).preview).toMatchObject({ url: 'https://x.test', videoId: null });
    expect(view(row({ data: { preview } })).data).toBeNull();
  });

  it('carries a vote, a credit line, a system line’s literals and a proposal line as kept', () => {
    const vote = { kind: 'kick', target: 'b', result: null } as never;
    expect(view(row({ kind: 'vote', data: { vote } })).data).toEqual({ vote });
    const credit = { by: 'a', to: 'b', delta: 5, tier: 'good', words: 'bien' };
    expect(view(row({ kind: 'credit', authorId: null, data: credit })).data).toEqual(credit);
    expect(view(row({ kind: 'system', data: { literal: [{ at: 1, len: 2 }] } })).data).toEqual({
      literal: [{ at: 1, len: 2 }],
    });
    const proposal = { proposal: { id: 3, title: 'Idea' }, mentions: [mention] };
    expect(view(row({ kind: 'proposal', data: proposal })).data).toEqual(proposal);
  });

  it('leaves out a field no kind owns', () => {
    expect(view(row({ data: { mentions: [mention], stray: 1 } as never })).data).toEqual({ mentions: [mention] });
  });

  it('shows a poll as its reader sees it: his own answer, and the answers only once it is closed', () => {
    const open = ofKind(view(row({ kind: 'poll', data: { chatPoll: poll } }), 'a'), 'poll').data.chatPoll;
    expect(open).toMatchObject({ count: 1, mine: 0, answered: ['a'], answers: null });
    const closed = ofKind(view(row({ kind: 'poll', data: { chatPoll: { ...poll, closed: true } } }), 'b'), 'poll').data
      .chatPoll;
    expect(closed).toMatchObject({ mine: null, answers: { a: 0 } });
    expect(view(row({ kind: 'text', data: { chatPoll: poll } as never })).data).toBeNull();
  });

  it('shows none of a kind’s own data until its module says how (a poll’s answers never by default)', () => {
    const m = row({ kind: 'poll', data: { chatPoll: { ...poll, closed: true } } });
    expect(messageView(m, {}, null, undefined, { me: 'a', kinds: new Map() }).data).toBeNull();
  });

  it('reads a poll kept before the minimum: a minimum of 1, its author kept (null when none)', () => {
    const { min: _m, ...before } = poll;
    expect(storedPoll({ ...before, author: 'h' })).toMatchObject({ author: 'h', min: 1, secret: false });
    expect(storedPoll({ ...before, author: undefined }).author).toBeNull();
  });

  it('gives a document read again with its pictures, its title as the text', () => {
    const doc = makeDoc('Title', p(t('body')));
    const v = ofKind(view(row({ kind: 'doc', text: 'whole', data: { doc, mentions: [mention] } })), 'doc');
    expect(v.data).toMatchObject({ mentions: [mention], pictures: {} });
    expect(v.data.doc).toEqual(doc);
    expect(v.text).toBe('Title');
  });

  it('gives a document its mentions and the players it concerns: its author first, then those frozen, each once', () => {
    const doc = makeDoc('T', p(t('x')));
    const data = (over: Partial<Row>) => ofKind(view(row({ kind: 'doc', ...over })), 'doc').data;
    // no mention (a row kept without the two fields)
    expect(data({ data: { doc } })).toMatchObject({ mentions: [], participants: ['a'] });
    // an « @activity »: the participants frozen when it was sent (never its author) after him
    const activity = { special: 'activity' as const, at: 0, len: 9 };
    expect(data({ data: { doc, mentions: [activity], participants: ['b', 'c'] } })).toMatchObject({
      mentions: [activity],
      participants: ['a', 'b', 'c'],
    });
    expect(data({ data: { doc, participants: ['b', 'a', 'b'] } }).participants).toEqual(['a', 'b']);
    // its author's account deleted since: the frozen ones only
    expect(data({ authorId: null, data: { doc } }).participants).toEqual([]);
    expect(data({ authorId: null, data: { doc, participants: ['b'] } }).participants).toEqual(['b']);
    // a player's text: its own, as kept
    expect(view(row({ data: { mentions: [mention] } })).data).toEqual({ mentions: [mention] });
  });
});
