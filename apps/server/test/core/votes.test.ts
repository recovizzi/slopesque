// The votes launched from the chat (Votes), with @nestjs/testing: its message rewritten at each vote, decided when
// everyone voted or after 2 minutes, the votes a restart left open cancelled — the MessageStore and the registry mocked.
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOTE_MS, type Vote } from '@slopesque/engines';
import { MessageStore } from '../../src/messages/message-store.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { VOTE_CANCELLED, Votes } from '../../src/rooms/votes.service.js';
import { playing } from './fixtures.js';

async function setup(connected: string[]) {
  const order: string[] = [];
  const chat = {
    sendVote: vi.fn(async (_room: string, _by: string, _vote: Vote) => ({ id: 7, message: { id: 7 } })),
    updateVote: vi.fn(async (_id: number, vote: Vote): Promise<{ id: number; vote: Vote } | null> => {
      order.push(`save:${vote.result ?? 'open'}`);
      return { id: 7, vote };
    }),
    cancelOpenVotes: vi.fn(async (): Promise<string[]> => []),
    send: vi.fn(async (_o: { roomId: string; authorId: string | null; text: string; kind: string }) => ({})),
  };
  const emitted: { type: string }[] = [];
  const rooms = {
    connected: () => connected,
    all: () => [] as RoomRt[],
  };
  const events = { emit: vi.fn((_rt: RoomRt, e: { type: string }) => emitted.push(e)) };
  const module = await Test.createTestingModule({
    providers: [
      Votes,
      { provide: MessageStore, useValue: chat },
      { provide: RoomRegistry, useValue: rooms },
      { provide: RoomEvents, useValue: events },
    ],
  }).compile();
  const votes = module.get(Votes),
    outcome = vi.fn(async (_rt: RoomRt, _v: Vote) => {
      order.push('outcome');
    });
  votes.on('activity', outcome);
  return { votes, chat, rooms, emitted, order, outcome };
}

const ask = { kind: 'activity', by: 'a', label: 'propose' } as const;

describe('Votes', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('launch: the message sent, the vote open; one at a time', async () => {
    const { votes, chat, emitted } = await setup(['a', 'b', 'c']);
    const rt = playing();
    await votes.launch(rt, ask);
    expect(chat.sendVote).toHaveBeenCalledOnce();
    expect(rt.vote?.id).toBe(7);
    expect(rt.vote?.v.yesVoters).toEqual(['a']);
    expect(emitted.map(e => e.type)).toEqual(['message-added']);
    await expect(votes.launch(rt, ask)).rejects.toThrow('Un vote est déjà en cours');
  });

  it('cast: rewritten at each vote; decided at once when everyone voted, then its outcome runs', async () => {
    const { votes, order, outcome, emitted } = await setup(['a', 'b', 'c']);
    const rt = playing();
    await votes.launch(rt, ask);
    await votes.cast(rt, 'b', 7, true);
    expect(order).toEqual(['save:open']);
    expect(rt.vote).not.toBeNull();
    await votes.cast(rt, 'c', 7, false);
    expect(order).toEqual(['save:open', 'save:open', 'save:yes', 'outcome']);
    expect(rt.vote).toBeNull();
    expect(outcome).toHaveBeenCalledWith(rt, expect.objectContaining({ result: 'yes' }));
    expect(emitted.map(e => e.type)).toEqual([
      'message-added',
      'message-updated',
      'message-updated',
      'message-updated',
    ]);
  });

  it('cast: refused for a finished vote and for a player who was not connected', async () => {
    const { votes } = await setup(['a', 'b']);
    const rt = playing();
    await expect(votes.cast(rt, 'b', 7, true)).rejects.toThrow('Ce vote est terminé.');
    await votes.launch(rt, ask);
    await expect(votes.cast(rt, 'z', 7, true)).rejects.toThrow('Tu ne votes pas');
    await expect(votes.cast(rt, 'b', 8, true)).rejects.toThrow('Ce vote est terminé.');
  });

  it('a vote whose message is gone: nothing sent, still decided', async () => {
    const { votes, chat, emitted, outcome } = await setup(['a', 'b']);
    const rt = playing();
    await votes.launch(rt, ask);
    chat.updateVote.mockResolvedValue(null);
    await votes.cast(rt, 'b', 7, true);
    expect(emitted.map(e => e.type)).toEqual(['message-added']);
    expect(rt.vote).toBeNull();
    expect(outcome).toHaveBeenCalledOnce();
  });

  it('alone: decided at once', async () => {
    const { votes, outcome } = await setup(['a']);
    const rt = playing();
    await votes.launch(rt, ask);
    expect(rt.vote).toBeNull();
    expect(outcome).toHaveBeenCalledOnce();
  });

  it('timeout: closed after 2 minutes; a no does nothing; too few voters is a quorum failure', async () => {
    const { votes, order, outcome, chat } = await setup(['a', 'b', 'c', 'd']);
    const rt = playing();
    await votes.launch(rt, ask); // 1 yes of 4: under the half
    await vi.advanceTimersByTimeAsync(VOTE_MS - 1);
    expect(rt.vote).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(rt.vote).toBeNull();
    expect(order).toEqual(['save:quorum']);
    expect(chat.updateVote.mock.calls[0]![1].result).toBe('quorum');
    expect(outcome).not.toHaveBeenCalled();
  });

  it('cancelOpen at start, said in the room of each vote cancelled; the clocks stopped at shutdown', async () => {
    const { votes, chat, rooms } = await setup(['a', 'b']);
    chat.cancelOpenVotes.mockResolvedValueOnce(['r1', 'r2']);
    await votes.onModuleInit();
    expect(chat.cancelOpenVotes).toHaveBeenCalledOnce();
    expect(chat.send.mock.calls.map(([o]) => o)).toEqual(
      ['r1', 'r2'].map(roomId => ({ roomId, authorId: null, text: VOTE_CANCELLED, kind: 'system' })),
    );
    expect(VOTE_CANCELLED).toBe('Le serveur a redémarré : vote annulé.');
    const rt = playing();
    await votes.launch(rt, ask);
    rooms.all = () => [rt];
    votes.onModuleDestroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
