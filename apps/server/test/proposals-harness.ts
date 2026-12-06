// The Propositions tests' harness (openspec: add-proposals-app): the Texte riche harness (the built server, players
// joined to a room, pictures and stickers) with the propositions' intents, their `proposal` events (outside the
// numbered ones), the database to move a proposition's times back, and the admin console.
import { execFileSync } from 'node:child_process';
import { expect } from 'vitest';
import postgres from 'postgres';
import type { Socket } from 'socket.io-client';
import type { ProposalEvent, RichDoc } from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { harness, type Player } from './richtext-harness.js';

export function proposalsHarness(base: number) {
  const h = harness(base);
  let db: postgres.Sql | null = null;
  const sql = () => db!;
  const players: Player[] = [];

  /** A room with these players, the first one its host. */
  async function room(...names: string[]) {
    const key = h.newRoom();
    const list: Player[] = [];
    for (const n of names) list.push(await h.player(n, key));
    players.push(...list);
    const [r] = await sql()`select id from rooms where key = ${key}`;
    return { key, id: r!.id as string, players: list };
  }

  /** `p` publishes `d`: its id (the answer must be ok). */
  async function publish(p: Player, d: RichDoc) {
    const r = await h.ask<{ id: number }>(p.s, 'proposal:post', { doc: d });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    return (r as { value: { id: number } }).value.id;
  }

  /** The intent's refusal (it must be refused). */
  async function refusal(p: Player, intent: string, body: unknown) {
    const r = await h.ask(p.s, intent, body);
    expect(r.ok, JSON.stringify(r)).toBe(false);
    return (r as { error: string }).error;
  }

  /** The intent's value (it must be accepted). */
  async function value<T>(p: Player, intent: string, body: unknown) {
    const r = await h.ask<T>(p.s, intent, body);
    expect(r.ok, JSON.stringify(r)).toBe(true);
    return (r as { value: T }).value;
  }

  /** The first `proposal` event `pick` accepts. */
  const nextProposal = <T extends ProposalEvent>(s: Socket, pick: (e: ProposalEvent) => e is T) =>
    new Promise<T>(res => {
      const on = (e: ProposalEvent) => {
        if (!pick(e)) return;
        s.off('proposal', on);
        res(e);
      };
      s.on('proposal', on);
    });

  /** The proposition published `ms` ago, its edit opened `opened` ms ago (null: never). */
  const aged = (id: number, ms: number, opened: number | null = null) =>
    sql()`update proposals set created_at = now() - make_interval(secs => ${ms / 1000}),
      edit_opened_at = ${opened === null ? null : sql()`now() - make_interval(secs => ${opened / 1000})`} where id = ${id}`;

  /** An admin command's output (`--yes` or not); its errors in its output too. */
  const admin = (...args: string[]) => {
    try {
      return execFileSync(process.execPath, ['dist/admin.js', ...args], {
        env: h.env,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      const x = e as { stdout?: string; stderr?: string };
      return `${x.stdout ?? ''}${x.stderr ?? ''}`;
    }
  };

  async function start() {
    await h.start();
    db = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
  }
  async function stop() {
    for (const p of players) p.s.close();
    await db?.end();
    h.stop();
  }
  return { ...h, sql, room, publish, refusal, value, nextProposal, aged, admin, start, stop };
}
