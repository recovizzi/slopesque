// /effet over the real server: sent to everyone on the « effect » channel (not numbered, not kept), 3 fireworks at once at
// most, one effect on a photo at a time and only on a player of the room, a screamer's image relayed (never stored).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type EffectView, type RoomState } from '@slopesque/shared';
import { ask, dbUp, once, startServer, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const fx = (s: Socket) => once<EffectView>(s, 'effect');

describe.skipIf(!dbUp)('/effet', () => {
  let a: Socket,
    b: Socket,
    c: Socket,
    idB = '';
  beforeAll(async () => {
    srv = await startServer();
    const key = await srv.room();
    a = await connect();
    b = await connect();
    c = await connect();
    for (const s of [a, b, c]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      if (s === b) idB = j.value.me;
    }
  });
  afterAll(() => srv?.stop());

  it('fireworks for everyone, three at once at most', async () => {
    const seen = fx(b);
    for (let i = 0; i < 3; i++)
      expect((await ask(a, 'effect:send', { kind: 'firework', target: null, picture: null })).ok).toBe(true);
    expect((await seen).kind).toBe('firework');
    expect(await ask(a, 'effect:send', { kind: 'firework', target: null, picture: null })).toMatchObject({
      ok: false,
      error: "3 feux d'artifice sont déjà en cours : attends un instant.",
    });
  });

  it('on a photo: a player of the room, one at a time; confetti in his colour', async () => {
    expect(await ask(c, 'effect:send', { kind: 'tomato', target: null, picture: null })).toMatchObject({ ok: false });
    expect(
      await ask(c, 'effect:send', { kind: 'tomato', target: '00000000-0000-4000-8000-000000000000', picture: null }),
    ).toMatchObject({ ok: false, error: "Ce joueur n'est pas dans le salon." });
    const seen = fx(b);
    expect((await ask(c, 'effect:send', { kind: 'tomato', target: idB, picture: null })).ok).toBe(true);
    expect(await seen).toMatchObject({ kind: 'tomato', target: idB });
    expect(await ask(c, 'effect:send', { kind: 'hammer', target: idB, picture: null })).toMatchObject({
      ok: false,
      error: 'Un effet est déjà en cours sur une photo : attends sa fin.',
    });
    const colour = fx(a);
    expect((await ask(c, 'effect:send', { kind: 'confetti', target: idB, picture: null })).ok).toBe(true);
    expect(typeof (await colour).hue).toBe('number');
  });

  it('a screamer: an emoji, or an image relayed as it is; anything else refused', async () => {
    expect(
      await ask(b, 'effect:send', {
        kind: 'screamer',
        target: null,
        picture: { kind: 'image', value: 'https://example.com/x.png' },
      }),
    ).toMatchObject({ ok: false });
    expect(
      await ask(b, 'effect:send', {
        kind: 'screamer',
        target: null,
        picture: { kind: 'gif', value: 'https://evil.example/x.gif' },
      }),
    ).toMatchObject({ ok: false });
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const seen = fx(a);
    expect(
      (await ask(b, 'effect:send', { kind: 'screamer', target: null, picture: { kind: 'image', value: png } })).ok,
    ).toBe(true);
    expect((await seen).picture).toEqual({ kind: 'image', src: png });
    expect(
      await ask(b, 'effect:send', { kind: 'screamer', target: null, picture: { kind: 'emoji', value: '😱' } }),
    ).toMatchObject({
      ok: false,
      error: 'Un screamer est déjà affiché : attends sa fin.',
    });
  });
});
