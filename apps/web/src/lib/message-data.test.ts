import { mentionsMe, type MessageKindData, type RichDoc } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { docDataOf, openVote, proposalDataOf } from './message-data';
import { message, vote } from '../testing/room';

const doc: RichDoc = { v: 1, title: 'T', content: [] };
/** A message's kind and data as a server might send them, outside what this panel's types say. */
const sent = (kind: MessageKindData['kind'], data: unknown) => ({ kind, data }) as MessageKindData;

describe('a document', () => {
  test('reads a message of kind doc only, of a format this panel reads', () => {
    expect(docDataOf(sent('text', { doc }))).toBeNull();
    expect(docDataOf(sent('doc', { doc: { v: 2 } }))).toBeNull();
    expect(docDataOf(sent('doc', { doc }))?.pictures).toEqual({});
  });
  test('its mentions and the players it concerns as given, its author first; none of either for a kept one without', () => {
    const activity = { special: 'activity', at: 0, len: 9 } as const;
    const m = message({
      kind: 'doc',
      from: 'lea',
      data: { doc, pictures: {}, mentions: [activity], participants: ['lea', 'hugo'] },
    });
    expect(docDataOf(m)).toMatchObject({ mentions: [activity], participants: ['lea', 'hugo'] });
    expect(docDataOf(sent('doc', { doc }))).toMatchObject({ mentions: [], participants: [] });
    // named first, its author is never mentioned by his own document; a participant frozen for its « @activity » is
    expect(mentionsMe(m, 'lea')).toBe(false);
    expect(mentionsMe(m, 'hugo')).toBe(true);
  });
});

describe('the other kinds', () => {
  test('a proposition’s line needs its id and title; its mentions come with it', () => {
    expect(proposalDataOf(sent('proposal', { proposal: { id: 4, title: 'T' } }))).toEqual({
      proposal: { id: 4, title: 'T' },
      mentions: [],
    });
    expect(proposalDataOf(sent('proposal', { proposal: { id: 'x', title: 'T' } }))).toBeNull();
    expect(proposalDataOf(sent('proposal', null))).toBeNull();
    expect(proposalDataOf(sent('text', { proposal: { id: 4, title: 'T' } }))).toBeNull();
  });

  test('the vote running: the latest one without a result', () => {
    const m = (id: number, result?: 'yes' | 'no') =>
      message({ id, from: null, kind: 'vote', data: { vote: vote(result && { result }) } });
    expect(openVote([m(1), m(2, 'yes')])).toMatchObject({ id: 1 });
    expect(openVote([m(1), m(2)])).toMatchObject({ id: 2 });
    expect(openVote([m(1, 'no')])).toBeNull();
    expect(openVote([message({ text: 'salut' })])).toBeNull();
  });
});
