// La Coinche over the real server: a game with robots; my hand only; my words and cards checked; a deal finished by
// the robots after I leave, my team's points kept; the host's target.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type CardsView, type RoomState } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const cards = (s: Socket, f: (c: CardsView) => boolean) =>
  waitFor(s, e => (e.type === 'cards' && f(e.cards) ? e.cards : undefined), 'cards update');

describe.skipIf(!dbUp)('Coinche', () => {
  let host: Socket,
    a: Socket,
    me = '';
  beforeAll(async () => {
    srv = await startServer({ env: { ROBOT_DELAY_MS: '5' } });
    const key = await srv.room();
    host = await connect();
    a = await connect();
    for (const s of [host, a]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      if (s === a) me = j.value.me;
    }
    expect(
      (await ask(host, 'activity:choose', { choice: { activity: 'cards', cardGame: 'coinche', playerCount: null } }))
        .ok,
    ).toBe(true);
    expect((await ask(a, 'coinche:set-target', { target: 1500 })).ok).toBe(false); // the host only
    expect((await ask(host, 'coinche:set-target', { target: 1500 })).ok).toBe(true);
    expect((await ask(host, 'coinche:set-target', { target: 1234 })).ok).toBe(false);
    expect((await ask(a, 'cards:set-deal-mode', { mode: 'classic' })).ok).toBe(false); // the host only
    expect((await ask(host, 'cards:set-deal-mode', { mode: 'classic' })).ok).toBe(true);
    expect((await ask(a, 'table:join')).ok).toBe(true);
  });
  afterAll(() => srv?.stop());

  it("a game: my hand only; a bid under the contract refused; a deal finished by the robots after I leave, my team's points mine", async () => {
    const mine = cards(
      a,
      c => !!c.coinche && c.coinche.phase === 'bid' && c.coinche.turn === c.seats.find(s => s.player === me)?.id,
    );
    expect((await ask(host, 'cards:deal')).ok).toBe(true);
    const c = await mine,
      seat = c.seats.find(s => s.player === me)!.id,
      g = c.coinche!;
    expect([c.seats.length, g.target]).toEqual([4, 1500]);
    expect(g.hands[seat]!.every(x => x.r > 0)).toBe(true);
    expect(
      Object.entries(g.hands)
        .filter(([s]) => s !== seat)
        .every(([, h]) => h.every(x => x.r === 0)),
    ).toBe(true);
    // a bid names its value and its trump (the engines' Coinche.Say): never completed by the server
    expect(await ask(a, 'coinche:bid', { kind: 'bid' })).toEqual({ ok: false, error: 'Demande invalide.' });
    if (g.contract)
      expect((await ask(a, 'coinche:bid', { kind: 'bid', value: 80, suit: 'S' })).ok).toBe(g.contract.value < 80);
    const done = cards(host, v => !!v.coinche?.result || (v.coinche?.note !== '' && v.coinche?.phase === 'done'));
    expect((await ask(a, 'coinche:bid', { kind: 'pass' })).ok).toBe(true);
    await ask(a, 'table:leave');
    const view = await done,
      end = view.coinche!;
    if (end.result) {
      expect(end.result.score[0] + end.result.score[1]).toBeGreaterThan(0);
      expect(view.paid[seat]).toBe(me); // the deal I began: my team's points are mine
    }
  });
});
