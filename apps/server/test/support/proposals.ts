// The Propositions tests' share (openspec: add-proposals-app): rooms with their players, the propositions' intents,
// their `proposal` events (outside the numbered ones) and a proposition's times moved back in the database.
import { expect } from 'vitest';
import type { Socket } from 'socket.io-client';
import type { ProposalEvent, RichDoc } from '@slopesque/shared';
import { ask, EVENT_MS, type Player, type Server } from './server.js';

/** `server`: the running server (read when a function is called, the server starting after this is set up). */
export function proposals(server: () => Server) {
  /** A room with these players, the first one its host. */
  async function room(...names: string[]) {
    const srv = server();
    const key = await srv.room();
    const list: Player[] = [];
    for (const n of names) list.push(await srv.player({ name: n, join: key }));
    const [r] = await srv.db`select id from rooms where key = ${key}`;
    return { key, id: r!.id as string, players: list };
  }

  /** `p` publishes `d`: its id (the answer must be ok). */
  async function publish(p: Player, d: RichDoc) {
    const r = await ask<{ id: number }>(p.s, 'proposal:post', { doc: d });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    return (r as { value: { id: number } }).value.id;
  }

  /** The intent's refusal (it must be refused). */
  async function refusal(p: Player, intent: string, body: unknown) {
    const r = await ask(p.s, intent, body);
    expect(r.ok, JSON.stringify(r)).toBe(false);
    return (r as { error: string }).error;
  }

  /** The intent's value (it must be accepted). */
  async function value<T>(p: Player, intent: string, body: unknown) {
    const r = await ask<T>(p.s, intent, body);
    expect(r.ok, JSON.stringify(r)).toBe(true);
    return (r as { value: T }).value;
  }

  /** The first `proposal` event `pick` accepts. */
  const nextProposal = <T extends ProposalEvent>(s: Socket, pick: (e: ProposalEvent) => e is T, ms = EVENT_MS) =>
    new Promise<T>((res, rej) => {
      const on = (e: ProposalEvent) => {
        if (!pick(e)) return;
        clearTimeout(timer);
        s.off('proposal', on);
        res(e);
      };
      const timer = setTimeout(() => {
        s.off('proposal', on);
        rej(new Error(`no matching "proposal" event within ${ms} ms`));
      }, ms);
      s.on('proposal', on);
    });

  /** The proposition published `ms` ago, its edit opened `opened` ms ago (null: never). */
  const aged = (id: number, ms: number, opened: number | null = null) => {
    const { db } = server();
    return db`update proposals set created_at = now() - make_interval(secs => ${ms / 1000}),
      edit_opened_at = ${opened === null ? null : db`now() - make_interval(secs => ${opened / 1000})`} where id = ${id}`;
  };

  return { room, publish, refusal, value, nextProposal, aged };
}
