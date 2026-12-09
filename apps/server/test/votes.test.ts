// Commands over the real server: /hote refused while the host is here, a vote (accepted when everyone voted), /activity
// by the host, the social credit (never to oneself, said in the chat), the votes left open by a restart cancelled.
import { newCode } from '@slopesque/engines';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import type { RoomState } from '@slopesque/shared';
import { ask, dbUp, nextEvent, startServer, type Server } from './support/server.js';

let srv: Server;
const connect = async (code: string) => (await srv.player({ code })).s;

describe.skipIf(!dbUp)('commands and votes', () => {
  let key = '';
  const codes = [newCode(), newCode(), newCode()];
  const ids: string[] = [];
  let a: Socket, b: Socket, c: Socket;
  beforeAll(async () => {
    srv = await startServer();
    key = await srv.room();
    [a, b, c] = (await Promise.all(codes.map(connect))) as [Socket, Socket, Socket];
    for (const s of [a, b, c]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      ids.push(j.value.me);
    }
  });
  afterAll(() => srv?.stop());

  it('/hote while the host is here: refused, to the asker only; the host gives the role', async () => {
    const said = nextEvent(c, 'message-added');
    expect(await ask(b, 'host:ask')).toEqual({
      ok: false,
      error: "L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min.",
    });
    expect(await ask(a, 'host:ask')).toEqual({ ok: true, value: 'already' });
    const host = nextEvent(c, 'host');
    expect((await ask(a, 'host:give', { to: ids[1] })).ok).toBe(true);
    expect((await host).host).toBe(ids[1]);
    // the first line the room sees is the role given: /hote wrote nothing
    expect((await said).message).toMatchObject({ kind: 'system', text: expect.stringMatching(/ devient l'hôte\.$/) });
  });

  it('/activity by another player: a vote; accepted when everyone voted', async () => {
    const opened = nextEvent(a, 'message-added', e => e.message.kind === 'vote');
    expect(await ask(a, 'activity:choose', { choice: { activity: 'chat' } })).toMatchObject({
      ok: false,
      error: 'Déjà en cours : Chat.', // the activity played, in the same format: nothing to vote for
    });
    expect(await ask(a, 'activity:choose', { choice: { activity: 'wheel' } })).toMatchObject({
      ok: true,
      value: 'vote',
    });
    const vote = (await opened).message;
    expect(vote.data).toMatchObject({ vote: { kind: 'activity', yesVoters: [ids[0]], voters: ids } });
    expect(await ask(c, 'activity:choose', { choice: { activity: 'disk', mode: null } })).toMatchObject({
      ok: false,
      error: 'Un vote est déjà en cours dans le chat : attends sa fin.',
    });
    const decided = (d: Record<string, unknown> | null | undefined) =>
      !!(d?.vote as { result?: string } | undefined)?.result;
    const result = nextEvent(c, 'message-updated', e => e.message.id === vote.id && decided(e.message.data));
    await ask(b, 'vote:cast', { id: vote.id, yes: true });
    await ask(c, 'vote:cast', { id: vote.id, yes: false });
    expect((await result).message.data).toMatchObject({ vote: { result: 'yes' } });
  });

  it('/activity: a ready activity applied by the host (all the card games now); an unknown one refused', async () => {
    expect(await ask(b, 'activity:choose', { choice: { activity: 'chat' } })).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'coinche', playerCount: null } }),
    ).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect((await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'bridge' } })).ok).toBe(false);
    // the game played at other settings: applied; at the same: refused, said with the table's number of players
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'coinche', playerCount: 4 } }),
    ).toMatchObject({
      ok: false,
      error: 'Déjà en cours : Coinche.',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', playerCount: 5 } }),
    ).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', playerCount: null } }),
    ).toMatchObject({
      ok: false,
      error: 'Déjà en cours : Tarot à 5.',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', playerCount: 4 } }),
    ).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect(await ask(b, 'activity:choose', { choice: { activity: 'chat' } })).toMatchObject({
      ok: true,
      value: 'applied',
    });
  });

  it('social credit: never to oneself; said in the chat; the credit follows', async () => {
    expect(await ask(a, 'credit:give', { to: ids[0], delta: 10 })).toMatchObject({
      ok: false,
      error: 'Impossible de se donner du crédit soi-même.',
    });
    const said = nextEvent(c, 'message-added', e => e.message.kind === 'credit'),
      member = nextEvent(c, 'member', e => e.member.id === ids[1]);
    expect((await ask(a, 'credit:give', { to: ids[1], delta: -20 })).ok).toBe(true);
    expect((await said).message.data).toMatchObject({ by: ids[0], to: ids[1], delta: -20, tier: 'mise aux fers' });
    expect((await member).member.credit).toBe(-20);
  });

  it('a vote left open by a restart is cancelled, and said', async () => {
    const opened = nextEvent(b, 'message-added', e => e.message.kind === 'vote');
    await ask(a, 'activity:choose', { choice: { activity: 'wheel' } });
    const id = (await opened).message.id as number;
    for (const s of [a, b, c]) s.close();
    await srv.restart();
    a = await connect(codes[0]!);
    const j = await ask<RoomState>(a, 'room:join', { key, after: null });
    if (!j.ok) throw new Error(j.error);
    expect(j.value.chat.messages.find(m => m.id === id)?.data).toMatchObject({ vote: { result: 'cancelled' } });
    expect(j.value.chat.messages.at(-1)?.text).toBe('Le serveur a redémarré : vote annulé.');
  });
});
