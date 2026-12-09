// The Trou du cul over the real server: only my own hand; robots play the free seats; leaving mid-round, a robot
// finishes it and the round's points stay mine; a full round played by robots ends with the roles.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type CardsView, type RoomState } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const cards = (s: Socket, f: (c: CardsView) => boolean) =>
  waitFor(s, e => (e.type === 'cards' && f(e.cards) ? e.cards : undefined), 'cards update');

describe.skipIf(!dbUp)('Trou du cul', () => {
  let host: Socket,
    a: Socket,
    me = '',
    keyOf = '';
  beforeAll(async () => {
    srv = await startServer({ env: { ROBOT_DELAY_MS: '5' } });
    const key = await srv.room();
    keyOf = key;
    host = await connect();
    a = await connect();
    for (const s of [host, a]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      if (s === a) me = j.value.me;
    }
    await ask(a, 'disk:join');
  });
  afterAll(() => srv?.stop());

  it('a deal: my hand only; robots on the free seats; leaving mid-round keeps my points; the round ends', async () => {
    expect(await ask(host, 'cards:set-player-count', { game: 'tdc', playerCount: 9 })).toMatchObject({ ok: false });
    expect((await ask(host, 'cards:set-player-count', { game: 'tdc', playerCount: 3 })).ok).toBe(true);
    const seen = cards(host, v => !v.tdc && v.seats.some(s => s.player === me)); // the others see it before the deal
    expect(await ask(a, 'table:join')).toMatchObject({ ok: true, value: 'ok' }); // seated before the deal
    await seen;
    const dealt = cards(a, c => !!c.tdc);
    expect((await ask(host, 'cards:deal')).ok).toBe(true);
    const c = await dealt;
    const mine = c.seats.find(s => s.player === me)!;
    expect(c.seats.filter(s => !s.player)).toHaveLength(2);
    expect(c.tdc!.hands[mine.id]!.every(x => x.r > 0)).toBe(true);
    expect(
      Object.entries(c.tdc!.hands)
        .filter(([id]) => id !== mine.id)
        .every(([, h]) => h.every(x => x.r === 0)),
    ).toBe(true);
    const over = cards(host, v => v.tdc?.turn === null);
    expect((await ask(a, 'table:leave')).ok).toBe(true);
    const end = await over;
    expect(end.paid[mine.id]).toBe(me);
    expect(Object.values(end.tdc!.roles).sort()).toEqual(['neutre', 'president', 'tdc']);
    expect(end.seats.find(s => s.id === mine.id)?.scorer).toBeNull();
    const score = async () =>
      ((await ask<RoomState>(a, 'room:join', { key: keyOf, after: null })) as { value: RoomState }).value.members.find(
        m => m.id === me,
      )!.scores;
    const before = await score();
    expect(await ask(a, 'table:join')).toMatchObject({ ok: true, value: 'ok' });
    expect(await score()).toEqual(before); // taking a seat after the round doesn't count its points again

    // « Réinitialiser la partie »: the Trou du cul's ranking back to zero, the Palmarès kept
    await ask(host, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tdc', playerCount: null } });
    const kept = (await ask<unknown[]>(a, 'palmares:list')) as { value: unknown[] };
    expect(kept.value.length).toBeGreaterThan(0);
    expect((await ask(a, 'score:reset')).ok).toBe(false); // the host only
    expect((await ask(host, 'score:reset')).ok).toBe(true);
    expect((await score()).tdc).toBeUndefined();
    expect(((await ask<unknown[]>(a, 'palmares:list')) as { value: unknown[] }).value).toHaveLength(kept.value.length);

    // the game's lines belong to its session: back in the Chat, they are no longer this activity's (the clients hide them)
    const during = ((await ask<RoomState>(a, 'room:join', { key: keyOf, after: null })) as { value: RoomState }).value;
    expect(during.scope).toMatch(/^cards#\d+$/);
    expect(during.chat.messages.find(m => m.text.startsWith('Manche'))?.scope).toMatch(/^cards#\d+$/); // a session of the cards
    await ask(a, 'chat:send', { replyTo: null, text: 'bien joué', mentions: [] });
    await ask(host, 'activity:choose', { choice: { activity: 'chat' } });
    const after = ((await ask<RoomState>(a, 'room:join', { key: keyOf, after: null })) as { value: RoomState }).value;
    expect(after.scope).toMatch(/^chat#\d+$/);
    expect(after.chat.messages.find(m => m.text.startsWith('Manche'))?.scope).toMatch(/^cards#/); // not the Chat's session: hidden now
    expect(after.chat.messages.find(m => m.text === 'bien joué')?.scope ?? null).toBeNull(); // a player's message stays
    expect(after.chat.messages.find(m => m.text.includes('passe à Chat'))?.scope ?? null).toBeNull(); // a general line stays
  });
});
