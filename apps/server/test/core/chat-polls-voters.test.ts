// Who a chat poll waits for (openspec: add-poll-app, « Fin d'un sondage du chat », « Minimum de votes »): the members
// active within the week (connected, or seen less than 7 days ago), its author among them; its minimum never closes it,
// only validates it; capped by the active members; a secret poll tells nothing about who voted, whoever looks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { last, post, setup } from './chat-poll-fixture.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the voters a chat poll expects', () => {
  it('closed when every expected voter answered, its author too', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b'], active: ['a', 'b'] });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'b', id, 0);
    expect(last(sent).closed).toBe(false); // its author may still answer
    await polls.answer(rt, 'a', id, 0);
    expect(last(sent)).toMatchObject({ closed: true, validated: true });
  });

  it('its minimum reached only validates it: it stays open until every expected voter answered', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b', 'c', 'd'], active: ['a', 'b', 'c', 'd'] });
    const { id } = await polls.post(rt, 'a', post()); // min: half of 4
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 0);
    await polls.answer(rt, 'c', id, 1);
    expect(last(sent)).toMatchObject({ closed: false, validated: true, count: 3, min: 2 });
    await polls.answer(rt, 'd', id, 1);
    expect(last(sent)).toMatchObject({ closed: true, validated: true, count: 4 });
  });

  it('a member absent for more than a week is not expected; one who comes back is', async () => {
    // d was last seen 8 days ago: not among the active ones
    const { rt, polls, sent, state } = await setup({ online: ['a', 'b', 'c'], active: ['a', 'b', 'c'] });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 0);
    state.active = ['a', 'b', 'c', 'd']; // d comes back while the poll is open
    await polls.answer(rt, 'c', id, 0);
    expect(last(sent).closed).toBe(false);
    await polls.answer(rt, 'd', id, 1);
    expect(last(sent)).toMatchObject({ closed: true, count: 4 });
  });

  it('without the member absent for more than a week, the answers of the others close it', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b'], active: ['a', 'b', 'c'], members: 4 });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 0);
    expect(last(sent).closed).toBe(false); // c, seen two days ago, is still expected
    await polls.answer(rt, 'c', id, 0);
    expect(last(sent).closed).toBe(true);
  });

  it('its minimum is capped by the members active within the week, not by all of them', async () => {
    const { rt, polls, stored } = await setup({ online: ['a', 'b'], active: ['a', 'b', 'c', 'd'] });
    expect(stored.get((await polls.post(rt, 'a', post({ min: 6 }))).id)!.min).toBe(4);
  });

  it('secret: nothing about who voted in any view, open or closed, the author included', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b', 'c'], active: ['a', 'b', 'c'] });
    const { id } = await polls.post(rt, 'a', post({ secret: true }));
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 1);
    for (const me of ['a', 'b', 'c']) expect(last(sent, me).answered).toEqual([]);
    await polls.answer(rt, 'c', id, 1);
    for (const me of ['a', 'b', 'c']) {
      const v = last(sent, me);
      expect(v.closed).toBe(true);
      const text = JSON.stringify({ ...v, mine: null, author: null });
      expect(text).not.toMatch(/"[abc]"/); // no member id (the author, shown as such, aside): the answers are aliases
      expect(v.answered).toEqual([]);
      expect(v.outcome?.ranked.every(r => r.ids.length === 0)).toBe(true);
    }
  });
});
