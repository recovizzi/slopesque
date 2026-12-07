// How every gateway runs an intent (IntentRunner), with @nestjs/testing: validated by zod, answered by an
// acknowledgement, an error said to the player or hidden, the sending limits (counted in memory: no Redis).
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { LIMITS } from '@slopesque/shared';
import { CacheService } from '../../src/cache/cache.service.js';
import { ENV } from '../../src/config/config.module.js';
import { UserError } from '../../src/errors.js';
import { IntentRunner } from '../../src/realtime/intent-runner.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { account, playing, socket } from './fixtures.js';

async function runner(rooms: Partial<RoomRegistry> = {}) {
  const module = await Test.createTestingModule({
    providers: [
      IntentRunner,
      CacheService,
      { provide: ENV, useValue: { REDIS_URL: undefined } },
      { provide: RoomRegistry, useValue: rooms },
    ],
  }).compile();
  module.useLogger(false);
  await module.init();
  return module.get(IntentRunner);
}

describe('IntentRunner', () => {
  it('refuses a body its zod schema rejects, without running it', async () => {
    const intents = await runner();
    let ran = false;
    const ack = await intents.run('room:check', { key: 42 }, async () => {
      ran = true;
      return 'ok';
    });
    expect(ack).toEqual({ ok: false, error: 'Demande invalide.' });
    expect(ran).toBe(false);
  });

  it('answers the value, or null for an intent that answers nothing', async () => {
    const intents = await runner();
    expect(await intents.run('room:check', { key: 'ABCD-EFGH' }, async v => (v.key ? 'unknown' : 'ok'))).toEqual({
      ok: true,
      value: 'unknown',
    });
    expect(await intents.run('room:leave', {}, async () => {})).toEqual({ ok: true, value: null });
  });

  it('says a UserError to the player, hides any other error', async () => {
    const intents = await runner();
    expect(
      await intents.run('room:leave', {}, async () => {
        throw new UserError('Pas maintenant.');
      }),
    ).toEqual({ ok: false, error: 'Pas maintenant.' });
    expect(
      await intents.run('room:leave', {}, async () => {
        throw new Error('boom');
      }),
    ).toEqual({ ok: false, error: 'Erreur du serveur : réessaie.' });
  });

  it("runs an intent in the player's room, or says he is in none", async () => {
    const rt = playing(),
      ana = account('Ana');
    const intents = await runner({ roomOf: () => rt });
    const s = socket(ana);
    expect(
      await intents.inRoom(s, 'host:ask', {}, async (_v, r, me) => (r === rt && me === ana ? 'already' : 'taken')),
    ).toEqual({ ok: true, value: 'already' });
    const none = await runner({
      roomOf: () => {
        throw new UserError("Tu n'es dans aucun salon.");
      },
    });
    expect(await none.inRoom(s, 'host:ask', {}, async () => 'already')).toEqual({
      ok: false,
      error: "Tu n'es dans aucun salon.",
    });
  });

  const SLOW = 'Trop de salons essayés : attends une minute.';
  it("limits a player's rate: over it, said to him (and not to another player)", async () => {
    const intents = await runner();
    const ana = socket(account('Ana')),
      bob = socket(account('Bob'));
    for (let i = 0; i < LIMITS.joins.count; i++) await intents.limit(ana, 'joins', SLOW);
    await expect(intents.limit(ana, 'joins', SLOW)).rejects.toThrow(SLOW);
    await expect(intents.limit(bob, 'joins', SLOW)).resolves.toBeUndefined();
    const ack = await intents.run('room:check', { key: 'ABCD-EFGH' }, async () => {
      await intents.limit(ana, 'joins', SLOW);
      return 'ok';
    });
    expect(ack).toEqual({ ok: false, error: SLOW });
  });
});
