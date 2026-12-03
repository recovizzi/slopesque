// The data migrations, run on rows of the shape they convert: in a temporary table of the same name (it hides the real
// one for this connection only, which stays untouched). Needs the development services (`pnpm services:up`); skipped
// with a message when Postgres can't be reached.
import { readFileSync } from 'node:fs';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { activityChoice } from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';

const up = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});
const migration = (name: string) => readFileSync(new URL(`../drizzle/${name}.sql`, import.meta.url), 'utf8');

describe.skipIf(!up)('data migrations', () => {
  let sql: postgres.Sql;
  beforeAll(() => {
    sql = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
  });
  afterAll(() => sql.end());

  it('0005: each room’s activity in its variant of the union, nothing lost (twice: the same)', async () => {
    const before: [object, object][] = [
      [{ activity: 'chat' }, { activity: 'chat' }],
      [{ activity: 'poll', mode: 'ray', cardGame: 'tarot' }, { activity: 'poll' }],
      [{ activity: 'disk' }, { activity: 'disk', mode: null }],
      [
        { activity: 'disk', mode: 'amphi' },
        { activity: 'disk', mode: 'amphi' },
      ],
      [{ activity: 'cards' }, { activity: 'cards', cardGame: 'tdc' }],
      [
        { activity: 'cards', cardGame: 'holdem', tarotPlayers: 5 },
        { activity: 'cards', cardGame: 'holdem' },
      ],
      [
        { activity: 'cards', cardGame: 'tarot' },
        { activity: 'cards', cardGame: 'tarot', tarotPlayers: null },
      ],
      [
        { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 },
        { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 },
      ],
      [{ activity: 'lowtide' }, { activity: 'lowtide' }],
      [{ activity: 'quiz' }, { activity: 'chat' }],
    ];
    await sql.begin(async tx => {
      await tx`create temporary table rooms (id serial primary key, rules jsonb not null) on commit drop`;
      for (const [activity] of before) await tx`insert into rooms (rules) values (${tx.json({ activity, scope: 4 })})`;
      await tx`insert into rooms (rules) values (${tx.json({ cards: { bots: 'fort' } })})`; // no activity: untouched
      for (let i = 0; i < 2; i++) await tx.unsafe(migration('0005_activity_choice_union'));
      const rows = await tx<{ rules: Record<string, unknown> }[]>`select rules from rooms order by id`;
      expect(rows.map(r => r.rules)).toEqual([
        ...before.map(([, activity]) => ({ activity, scope: 4 })),
        { cards: { bots: 'fort' } },
      ]);
    });
  });

  it('0008: every card game with its number of players, the Tarot keeping its own (twice: the same)', async () => {
    const before: [object, object][] = [
      [{ activity: 'chat' }, { activity: 'chat' }],
      [
        { activity: 'disk', mode: 'amphi' },
        { activity: 'disk', mode: 'amphi' },
      ],
      [
        { activity: 'cards', cardGame: 'tdc' },
        { activity: 'cards', cardGame: 'tdc', players: null },
      ],
      [
        { activity: 'cards', cardGame: 'holdem' },
        { activity: 'cards', cardGame: 'holdem', players: null },
      ],
      [
        { activity: 'cards', cardGame: 'coinche' },
        { activity: 'cards', cardGame: 'coinche', players: null },
      ],
      [
        { activity: 'cards', cardGame: 'tarot', tarotPlayers: null },
        { activity: 'cards', cardGame: 'tarot', players: null },
      ],
      [
        { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 },
        { activity: 'cards', cardGame: 'tarot', players: 5 },
      ],
      [
        { activity: 'cards', cardGame: 'holdem', players: 3 },
        { activity: 'cards', cardGame: 'holdem', players: 3 },
      ],
      [
        { activity: 'cards', cardGame: 'coinche', players: 6 },
        { activity: 'cards', cardGame: 'coinche', players: null },
      ],
    ];
    await sql.begin(async tx => {
      await tx`create temporary table rooms (id serial primary key, rules jsonb not null) on commit drop`;
      for (const [activity] of before) await tx`insert into rooms (rules) values (${tx.json({ activity, scope: 2 })})`;
      for (let i = 0; i < 2; i++) await tx.unsafe(migration('0008_activity_choice_players'));
      const rows = await tx<{ rules: Record<string, unknown> }[]>`select rules from rooms order by id`;
      expect(rows.map(r => r.rules)).toEqual(before.map(([, activity]) => ({ activity, scope: 2 })));
      for (const [, activity] of before) expect(activityChoice.parse(activity)).toEqual(activity); // the wire's shape
    });
  });

  it('0009: a room left on the Sondage back to the Chat, its settings and its running poll dropped (twice: the same)', async () => {
    const before: [object, object][] = [
      [
        {
          activity: { activity: 'poll' },
          poll: { seconds: 900, secret: true, round: 3 },
          live: { poll: 'Où ?' },
          scope: 5,
        },
        { activity: { activity: 'chat' }, live: {}, scope: 5 },
      ],
      [
        { activity: { activity: 'wheel' }, poll: { seconds: 300 }, live: { cards: 'tarot' } },
        { activity: { activity: 'wheel' }, live: { cards: 'tarot' } },
      ],
      [
        { activity: { activity: 'disk', mode: 'ray' }, scope: 2 },
        { activity: { activity: 'disk', mode: 'ray' }, scope: 2 },
      ],
      [{ cards: { bots: 'fort' } }, { cards: { bots: 'fort' } }],
    ];
    await sql.begin(async tx => {
      await tx`create temporary table rooms (id serial primary key, rules jsonb not null) on commit drop`;
      for (const [rules] of before) await tx`insert into rooms (rules) values (${tx.json(rules)})`;
      for (let i = 0; i < 2; i++) await tx.unsafe(migration('0009_remove_poll_activity'));
      const rows = await tx<{ rules: Record<string, unknown> }[]>`select rules from rooms order by id`;
      expect(rows.map(r => r.rules)).toEqual(before.map(([, rules]) => rules));
    });
  });

  it("0010: a room left on Low Tide back to the Chat, the integrations' addresses dropped (twice: the same)", async () => {
    const before: [object, object][] = [
      [
        { activity: { activity: 'lowtide' }, web: { lowtide: 'https://lowtide.example/' }, scope: 7 },
        { activity: { activity: 'chat' }, scope: 7 },
      ],
      [
        { activity: { activity: 'wheel' }, web: { lowtide: 'https://lowtide.example/' } },
        { activity: { activity: 'wheel' } },
      ],
      [
        { activity: { activity: 'cards', cardGame: 'tarot', players: 5 }, scope: 3 },
        { activity: { activity: 'cards', cardGame: 'tarot', players: 5 }, scope: 3 },
      ],
      [{ cards: { bots: 'fort' } }, { cards: { bots: 'fort' } }],
    ];
    await sql.begin(async tx => {
      await tx`create temporary table rooms (id serial primary key, rules jsonb not null) on commit drop`;
      for (const [rules] of before) await tx`insert into rooms (rules) values (${tx.json(rules)})`;
      for (let i = 0; i < 2; i++) await tx.unsafe(migration('0010_remove_lowtide_activity'));
      const rows = await tx<{ rules: Record<string, unknown> }[]>`select rules from rooms order by id`;
      expect(rows.map(r => r.rules)).toEqual(before.map(([, rules]) => rules));
      for (const [, rules] of before) {
        const a = (rules as { activity?: unknown }).activity;
        if (a) expect(activityChoice.parse(a)).toEqual(a); // the wire's shape
      }
    });
  });

  it('0011: a sticker kept before has its last use for date of addition', async () => {
    const backfill = migration('0011_library_updates')
      .split('--> statement-breakpoint')
      .find(x => x.includes('UPDATE "stickers"'))!;
    await sql.begin(async tx => {
      await tx`create temporary table stickers (id serial primary key, used_at timestamptz not null) on commit drop`;
      await tx`insert into stickers (used_at) values ('2026-11-02T10:00:00Z'), ('2026-12-01T08:30:00Z')`;
      await tx`alter table stickers add column created_at timestamptz default now() not null`;
      await tx.unsafe(backfill);
      const rows = await tx<{ same: boolean }[]>`select created_at = used_at as same from stickers order by id`;
      expect(rows.map(r => r.same)).toEqual([true, true]);
    });
  });
});
