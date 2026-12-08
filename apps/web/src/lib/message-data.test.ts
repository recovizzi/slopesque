import { mentionsMe, type MessageView, type RichDoc } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { creditOf, docDataOf, openVote, pollOf, proposalDataOf, voteOf } from './message-data';

const doc: RichDoc = { v: 1, title: 'T', content: [] };
const vote = { by: 'a', label: 'x', target: null, voters: [], yesVoters: [], noVoters: [], deadline: 1, result: null };

describe('a document', () => {
  test('reads a message of kind doc only', () => {
    expect(docDataOf({ kind: 'text', data: { doc } })).toBeNull();
    expect(docDataOf({ kind: 'doc', data: { doc: { v: 2 } } })).toBeNull();
    expect(docDataOf({ kind: 'doc', data: { doc } })?.pictures).toEqual({});
  });
  test('its mentions and the players it concerns as given, its author first; none of either for a kept one without', () => {
    const activity = { special: 'activity', at: 0, len: 9 } as const;
    const m = {
      kind: 'doc' as const,
      from: 'lea',
      data: { doc, pictures: {}, mentions: [activity], participants: ['lea', 'hugo'] },
    };
    expect(docDataOf(m)).toMatchObject({ mentions: [activity], participants: ['lea', 'hugo'] });
    expect(docDataOf({ kind: 'doc', data: { doc } })).toMatchObject({ mentions: [], participants: [] });
    // named first, its author is never mentioned by his own document; a participant frozen for its « @activity » is
    expect(mentionsMe(m, 'lea')).toBe(false);
    expect(mentionsMe(m, 'hugo')).toBe(true);
  });
});

describe('the other kinds', () => {
  test('a vote, a poll, a credit line: only from a message of their kind, with their data', () => {
    expect(voteOf({ kind: 'vote', data: { vote } })).toBe(vote);
    expect(voteOf({ kind: 'text', data: { vote } })).toBeNull();
    expect(voteOf({ kind: 'vote', data: null })).toBeNull();
    const chatPoll = { closed: false };
    expect(pollOf({ kind: 'poll', data: { chatPoll } })).toBe(chatPoll);
    expect(pollOf({ kind: 'vote', data: { chatPoll } })).toBeNull();
    const credit = { by: 'a', to: 'b', delta: 1, tier: 't', words: 'w' };
    expect(creditOf({ kind: 'credit', data: credit })).toEqual(credit);
    expect(creditOf({ kind: 'system', data: credit })).toBeNull();
  });

  test('a proposition’s line needs its id and title; its mentions come with it', () => {
    expect(proposalDataOf({ kind: 'proposal', data: { proposal: { id: 4, title: 'T' } } })).toEqual({
      proposal: { id: 4, title: 'T' },
      mentions: [],
    });
    expect(proposalDataOf({ kind: 'proposal', data: { proposal: { id: 'x', title: 'T' } } })).toBeNull();
    expect(proposalDataOf({ kind: 'text', data: { proposal: { id: 4, title: 'T' } } })).toBeNull();
  });

  test('the vote running: the latest one without a result', () => {
    const m = (id: number, result: 'yes' | 'no' | null): MessageView => ({
      id,
      from: null,
      kind: 'vote',
      text: '',
      at: 0,
      reply: null,
      reactions: {},
      media: null,
      preview: null,
      data: { vote: { ...vote, result } },
      scope: null,
      editedAt: null,
    });
    expect(openVote([m(1, null), m(2, 'yes')])).toMatchObject({ id: 1 });
    expect(openVote([m(1, null), m(2, null)])).toMatchObject({ id: 2 });
    expect(openVote([m(1, 'no')])).toBeNull();
  });
});
