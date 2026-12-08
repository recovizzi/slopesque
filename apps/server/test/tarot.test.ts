// The Tarot over the real server: a deal at 5 with robots; my hand only, the partner hidden from the others; a deal
// finished by the robots after I leave, my mark kept; the host's option (tricks shown). (The trumps' pictures: the
// Paquets de cartes, decks.test.ts.)
import { newCode } from '@slopesque/engines';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type CardsView, type RoomState } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';

let srv: Server;
const connect = async (code?: string) => (await srv.player({ code })).s;
const cards = (s: Socket, f: (c: CardsView) => boolean) =>
  waitFor(s, e => (e.type === 'cards' && f(e.cards) ? e.cards : undefined), 'cards update');

describe.skipIf(!dbUp)('Tarot', () => {
  let host: Socket,
    a: Socket,
    me = '',
    key = '';
  const hostCode = newCode();
  beforeAll(async () => {
    srv = await startServer({ env: { ROBOT_DELAY_MS: '5' } });
    key = await srv.room();
    host = await connect(hostCode);
    a = await connect();
    for (const s of [host, a]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      if (s === a) me = j.value.me;
    }
    await ask(a, 'disk:join');
    expect(
      (await ask(host, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', playerCount: 5 } })).ok,
    ).toBe(true);
    expect((await ask(a, 'table:join')).ok).toBe(true);
  });
  afterAll(() => srv?.stop());

  it('a deal at 5: my hand only; robots finish it after I leave; my mark kept', async () => {
    const dealt = cards(a, c => !!c.tarot);
    expect((await ask(host, 'cards:deal')).ok).toBe(true);
    const c = await dealt;
    const mine = c.seats.find(s => s.player === me)!;
    expect(c.seats).toHaveLength(5);
    expect(c.tarot!.hands[mine.id]!.every(x => x.r > 0 || x.kind === 'excuse')).toBe(true);
    expect(c.tarot!.chien.every(x => x.r === 0)).toBe(true);
    const done = cards(host, v => v.tarot?.phase === 'done' && !!v.tarot.result);
    await ask(a, 'table:leave');
    const end = await done;
    // everyone passed → a new deal after I left: that deal's seat is the robot's (no mark for me)
    expect(end.paid[mine.id]).toBe(end.tarot!.deal === c.tarot!.deal ? me : null);
    expect(Object.values(end.tarot!.result!.marks).reduce((x, y) => x + y, 0)).toBe(0);
  });

  it("the host sets the robots' level; at « fort » they finish a deal (with the bonuses in the result)", async () => {
    expect((await ask(a, 'cards:set-bots', { level: 'fort' })).ok).toBe(false); // the host only
    const set = cards(host, v => v.settings.bots === 'fort');
    expect((await ask(host, 'cards:set-bots', { level: 'fort' })).ok).toBe(true);
    await set;
    const done = cards(host, v => v.tarot?.phase === 'done' && !!v.tarot.result);
    expect((await ask(host, 'cards:deal')).ok).toBe(true);
    const end = await done;
    expect(end.tarot!.result).toHaveProperty('petit');
    expect(end.tarot!.result).toHaveProperty('chelem');
    expect(Object.values(end.tarot!.result!.marks).reduce((x, y) => x + y, 0)).toBe(0);
  }, 60_000); // whole deals played by the robots

  it("the host's option: the tricks shown or not", async () => {
    expect((await ask(a, 'tarot:set-tricks-visible', { visible: false })).ok).toBe(false); // the host only
    const hidden = cards(a, v => !v.tricksVisible);
    expect((await ask(host, 'tarot:set-tricks-visible', { visible: false })).ok).toBe(true);
    await hidden;
    const shown = cards(a, v => v.tricksVisible);
    expect((await ask(host, 'tarot:set-tricks-visible', { visible: true })).ok).toBe(true);
    await shown;
  });
});
