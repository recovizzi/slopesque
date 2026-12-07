// RoomLoader, with @nestjs/testing: each activity restored from the saved rules; the rounds a restart lost are
// forgotten, said in the chat and in a notice; the room's live games cleared; nothing lost, nothing said.
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { MessageStore, type SendOptions } from '../../src/messages/message-store.service.js';
import { Activities } from '../../src/rooms/activities.service.js';
import { RoomLoader } from '../../src/rooms/hub/room-loader.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { room } from './fixtures.js';

async function setup(lost: Record<string, string | null>) {
  const order: string[] = [];
  const list = Object.entries(lost).map(([key, l]) => ({
    key,
    init: vi.fn(() => void order.push(`init:${key}`)),
    restore: vi.fn(async () => (order.push(`restore:${key}`), l)),
    forget: vi.fn(async () => void order.push(`forget:${key}`)),
  }));
  const chat = { send: vi.fn(async (_line: SendOptions) => ({})) };
  const registry = { get: () => undefined, add: vi.fn(), saveRules: vi.fn(async () => void order.push('saveRules')) };
  const module = await Test.createTestingModule({
    providers: [
      RoomLoader,
      { provide: Activities, useValue: { all: () => list } },
      { provide: MessageStore, useValue: chat },
      { provide: RoomRegistry, useValue: registry },
    ],
  }).compile();
  return { loader: module.get(RoomLoader), order, chat, registry, list };
}

describe('RoomLoader', () => {
  it('nothing lost: every activity initialised then restored, nothing forgotten, said or noticed', async () => {
    const { loader, order, chat, registry } = await setup({ disk: null, wheel: null });
    const rt = await loader.open(room());
    expect(order).toEqual(['init:disk', 'init:wheel', 'restore:disk', 'restore:wheel']);
    expect(chat.send).not.toHaveBeenCalled();
    expect(rt.notice).toBeNull();
    expect(registry.saveRules).not.toHaveBeenCalled();
    expect(registry.add).toHaveBeenCalledWith(rt);
  });

  it('a lost round: forgotten after every restore, live games cleared, said in the chat and in a notice', async () => {
    const { loader, order, chat, registry, list } = await setup({ disk: null, wheel: 'le tirage', cards: 'la manche' });
    const rt = await loader.open(room({ rules: { live: { wheel: 'x' } } }));
    expect(order.slice(3)).toEqual([
      'restore:disk',
      'restore:wheel',
      'restore:cards',
      'forget:wheel',
      'forget:cards',
      'saveRules',
    ]);
    expect(list[0]!.forget).not.toHaveBeenCalled();
    expect(registry.saveRules).toHaveBeenCalledWith(rt, { live: {} });
    expect(chat.send).toHaveBeenCalledWith({
      roomId: rt.room.id,
      authorId: null,
      text: 'Le serveur a redémarré : le tirage et la manche en cours sont annulés.',
      kind: 'system',
    });
    expect(rt.notice).toMatchObject({ title: 'Partie perdue' });
    expect(rt.notice?.text).toContain('Le serveur a redémarré pendant le tirage et la manche : ils sont annulés.');
  });

  it('a single lost round is said in the singular', async () => {
    const { loader, chat } = await setup({ wheel: 'le tirage' });
    const rt = await loader.open(room());
    expect(chat.send.mock.calls[0]![0].text).toBe('Le serveur a redémarré : le tirage en cours est annulé(e).');
    expect(rt.notice?.text).toContain('la partie est annulée');
  });
});
