// @ts-check
// The icon's badge (src/unread.js): when the service worker asks the server, and what it shows of the answer.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { answeredBadge, unreadQuery } from '../src/unread.js';

const device = { code: 'ABCD-1234', server: 'https://example.test//', roomKey: 'room-1' };
const seen = { room: 'room-1', id: 41 };
/** @param {{ count: number, mentionCount: number, inGame: boolean }} value */
const ok = value => ({ ok: /** @type {const} */ (true), value });

describe('unread query', () => {
  it('asks the server about the room the panel showed last, since the last message it saw', () => {
    assert.deepEqual(unreadQuery(device, seen, 'all'), {
      url: 'https://example.test/api/unread',
      body: { code: 'ABCD-1234', room: 'room-1', after: 41 },
    });
  });
  it('asks nothing without an account, a server, a room, the room seen, or with the setting off', () => {
    assert.equal(unreadQuery(null, seen, 'all'), null);
    assert.equal(unreadQuery({ ...device, code: '' }, seen, 'all'), null);
    assert.equal(unreadQuery({ ...device, server: undefined }, seen, 'all'), null);
    assert.equal(unreadQuery({ ...device, roomKey: undefined }, seen, 'all'), null);
    assert.equal(unreadQuery(device, null, 'all'), null);
    assert.equal(unreadQuery(device, { room: 'room-2', id: 3 }, 'all'), null);
    assert.equal(unreadQuery(device, seen, 'off'), null);
  });
});

describe('answered badge', () => {
  it('drops an answer the panel overtook (it emptied the badge meanwhile)', () => {
    const answer = ok({ count: 3, mentionCount: 0, inGame: false });
    assert.equal(answeredBadge(answer, seen, { room: 'room-1', id: 42 }, 'all'), null);
    assert.equal(answeredBadge(answer, seen, { room: 'room-2', id: 41 }, 'all'), null);
    assert.equal(answeredBadge(answer, seen, null, 'all'), null);
  });
  it('shows no badge for a refusal or no answer', () => {
    assert.deepEqual(answeredBadge(null, seen, seen, 'all'), { count: 0, tone: 'danger' });
    const refused = { ok: /** @type {const} */ (false), error: 'unknown' };
    assert.deepEqual(answeredBadge(refused, seen, seen, 'all'), { count: 0, tone: 'danger' });
  });
  it('shows the count under the setting: red, blue with a mention, only the mentions in a game', () => {
    const red = answeredBadge(ok({ count: 3, mentionCount: 0, inGame: false }), seen, seen, 'all');
    assert.deepEqual([red?.count, red?.tone], [3, 'danger']);
    const blue = answeredBadge(ok({ count: 3, mentionCount: 1, inGame: false }), seen, seen, 'all');
    assert.deepEqual([blue?.count, blue?.tone], [3, 'accent']);
    const game = answeredBadge(ok({ count: 3, mentionCount: 1, inGame: true }), seen, seen, 'outside-games');
    assert.deepEqual([game?.count, game?.tone], [1, 'accent']);
    const mentions = answeredBadge(ok({ count: 3, mentionCount: 0, inGame: false }), seen, seen, 'mentions');
    assert.equal(mentions?.count, 0);
  });
});
