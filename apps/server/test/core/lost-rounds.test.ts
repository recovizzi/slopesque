import { describe, expect, it } from 'vitest';
import { lostRounds } from '../../src/rooms/lost-rounds.js';
import { isHere, newRoomRt } from '../../src/rooms/room-rt.js';
import { room } from './fixtures.js';

describe('the small shared definitions of the core', () => {
  it('says one cancelled round, or several', () => {
    expect(lostRounds(['le Tarot'])).toBe('le Tarot en cours est annulé(e)');
    expect(lostRounds(['le Tarot', 'la Roulette'])).toBe('le Tarot et la Roulette en cours sont annulés');
  });
  it('is here when connected or inside the grace, away otherwise', () => {
    expect(isHere({ sockets: new Set(['s']), awaySince: null, grace: null })).toBe(true);
    expect(isHere({ sockets: new Set(), awaySince: null, grace: setTimeout(() => {}, 0) })).toBe(true);
    expect(isHere({ sockets: new Set(), awaySince: 1, grace: null })).toBe(false);
  });
  it('starts a room empty: nobody here, no event sent, no slot filled', () => {
    const r = room(),
      rt = newRoomRt(r);
    expect([rt.room, rt.seq, rt.members.size, rt.vote, rt.notice, rt.slots]).toEqual([r, 0, 0, null, null, {}]);
  });
});
