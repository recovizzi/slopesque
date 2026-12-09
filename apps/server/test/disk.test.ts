// The Demi-disque over the real server: the host's ray hidden from the others, the reveal as soon as every candidate
// validated, the scores, the rules waiting for the end of the round; another activity and back: each one clicks
// « Participer » again (openspec: fix-seating-order).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type DiskView, type RoomState } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const disk = (s: Socket, f: (d: DiskView) => boolean) =>
  waitFor(s, e => (e.type === 'disk' && f(e.disk) ? e.disk : undefined), 'disk update');

describe.skipIf(!dbUp)('Demi-disque', () => {
  const ids: string[] = [];
  let host: Socket, a: Socket, b: Socket;
  beforeAll(async () => {
    srv = await startServer();
    const key = await srv.room();
    host = await connect();
    a = await connect();
    b = await connect();
    for (const s of [host, a, b]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      ids.push(j.value.me);
    }
    for (const s of [a, b]) expect((await ask(s, 'disk:join')).ok).toBe(true);
  });
  afterAll(() => srv?.stop());

  it('only the host starts; his ray hidden from the others', async () => {
    expect(await ask(a, 'disk:start', { word: 'France', target: 40 })).toMatchObject({
      ok: false,
      error: "Seul l'hôte peut faire ça.",
    });
    const seenA = disk(a, d => d.phase === 'guessing'),
      seenH = disk(host, d => d.phase === 'guessing');
    expect((await ask(host, 'disk:start', { word: 'France', target: 40 })).ok).toBe(true);
    expect((await seenA).target).toBeNull();
    expect((await seenH).target).toBe(40);
  });

  it('rules changed during the round wait; the reveal comes when everyone validated', async () => {
    expect(await ask(host, 'disk:set-rules', { roundSeconds: 60 })).toMatchObject({ ok: true, value: 'pending' });
    expect((await ask(a, 'disk:guess', { value: 41 })).ok).toBe(true);
    expect(await ask(a, 'disk:guess', { value: 10 })).toMatchObject({ ok: false, error: 'Tu as déjà validé.' });
    const revealed = disk(b, d => d.phase === 'reveal');
    await ask(b, 'disk:guess', { value: 90 });
    const d = await revealed;
    expect(d.target).toBe(40);
    expect(d.results[ids[1]!]).toMatchObject({ points: 150, perfect: true });
    expect(d.results[ids[2]!]!.points).toBe(0);
    expect(d.rules.roundSeconds).toBe(60);
  });

  it('the format chosen with the activity sets the voting mode (Amphithéâtre), and back', async () => {
    const amphi = disk(a, d => d.rules.mode === 'amphi');
    expect((await ask(host, 'activity:choose', { choice: { activity: 'disk', mode: 'amphi' } })).ok).toBe(true);
    expect((await amphi).rules.mode).toBe('amphi');
    const ray = disk(a, d => d.rules.mode === 'ray');
    expect((await ask(host, 'activity:choose', { choice: { activity: 'disk', mode: 'ray' } })).ok).toBe(true);
    expect((await ray).rules.mode).toBe('ray');
  });

  it('another mode keeps the candidates; another activity and back: each one clicks « Participer » again', async () => {
    const round = async (word: string) => {
      const seen = disk(a, d => d.phase === 'guessing' && d.word === word);
      expect((await ask(host, 'disk:start', { word, target: 50 })).ok).toBe(true);
      await seen;
    };
    await round('Japon'); // after the modes: still candidates
    expect((await ask(a, 'disk:guess', { value: 50 })).ok).toBe(true);
    const shown = disk(a, d => d.phase === 'reveal');
    expect((await ask(b, 'disk:guess', { value: 50 })).ok).toBe(true);
    await shown;
    expect((await ask(host, 'activity:choose', { choice: { activity: 'chat' } })).ok).toBe(true);
    expect((await ask(host, 'activity:choose', { choice: { activity: 'disk', mode: null } })).ok).toBe(true);
    await round('Chili');
    expect(await ask(a, 'disk:guess', { value: 50 })).toMatchObject({
      ok: false,
      error: "Clique d'abord « Participer ».",
    });
    expect((await ask(a, 'disk:join')).ok).toBe(true);
    expect((await ask(a, 'disk:guess', { value: 50 })).ok).toBe(true);
  });
});
