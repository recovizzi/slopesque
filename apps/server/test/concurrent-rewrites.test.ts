// A message rewritten by the server while its author edits it (or while another rewrite lands): a link's preview and an
// emoji renamed. On the real database, without a server: an edit is held open in a transaction (its row locked) while
// the rewrite runs, then committed; the rewrite then writes on what the edit left, never on what it read before.
import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LinkPreview } from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { ChatRewrites } from '../src/chat/chat-rewrites.service.js';
import * as schema from '../src/db/schema.js';
import type { MessageData } from '../src/db/schema.js';
import { MessageStore } from '../src/messages/message-store.service.js';
import { RoomEvents } from '../src/rooms/room-events.js';
import { playing, room } from './core/fixtures.js';
import { dbUp } from './support/server.js';

const json = (v: unknown) => JSON.stringify(v);
const PREVIEW: LinkPreview = {
  kind: 'card',
  url: 'https://e.test/',
  site: 'e.test',
  title: 'Titre',
  text: null,
  image: null,
  youtube: null,
};

describe.skipIf(!dbUp)('a message rewritten while it is edited', () => {
  let sql: postgres.Sql, store: MessageStore, rewrites: ChatRewrites, roomId: string;
  beforeAll(async () => {
    sql = postgres(loadEnv().DATABASE_URL, { max: 4, onnotice: () => {} });
    const db = drizzle(sql, { schema });
    store = new MessageStore(db, {} as never, {} as never);
    vi.spyOn(store, 'views').mockImplementation(async rows => rows.map(r => ({ id: r.id }) as never));
    rewrites = new ChatRewrites(db, store, new RoomEvents({ started: null } as never));
    [{ id: roomId }] = await sql<[{ id: string }]>`insert into rooms (key, name) values (${randomUUID()}, 'rewrites')
      returning id`;
  });
  afterAll(async () => {
    await sql`delete from rooms where id = ${roomId}`;
    await sql.end();
  });

  const message = async (text: string, data: MessageData | null) =>
    (
      await sql<[{ id: number }]>`insert into messages (room_id, kind, text, data)
        values (${roomId}, 'text', ${text}, ${data === null ? null : JSON.stringify(data)}::jsonb) returning id`
    )[0].id;
  const stored = async (id: number) =>
    (await sql<[{ text: string; data: MessageData | null }]>`select text, data from messages where id = ${id}`)[0];
  /** `edit` run in a transaction held open while `rewrite` starts, committed a moment later: the rewrite's result. */
  async function during<T>(
    id: number,
    edit: (tx: postgres.TransactionSql) => Promise<unknown>,
    rewrite: () => Promise<T>,
  ) {
    let commit!: () => void;
    const held = new Promise<void>(r => (commit = r));
    const locked = new Promise<void>(
      ready =>
        void sql.begin(async tx => {
          await tx`select 1 from messages where id = ${id} for update`;
          await edit(tx);
          ready();
          await held;
        }),
    );
    await locked;
    const result = rewrite();
    await new Promise(r => setTimeout(r, 300)); // the rewrite reaches the row and waits on it
    commit();
    return result;
  }

  it('a preview arriving for a text edited meanwhile is dropped, the edit kept whole', async () => {
    const id = await message('voir https://e.test/', { mentions: [] });
    const r = await during(
      id,
      tx => tx`update messages set text = 'voir @Léa', data = ${json({ mentions: [{ id: 'lea', at: 5, len: 4 }] })}::jsonb
        where id = ${id}`,
      () => store.setPreview(id, PREVIEW, 'voir https://e.test/'),
    );
    expect(r).toBeNull();
    expect(await stored(id)).toEqual({ text: 'voir @Léa', data: { mentions: [{ id: 'lea', at: 5, len: 4 }] } });
  });

  it('a preview is added to the data as written meanwhile, not as read before', async () => {
    const id = await message('voir https://e.test/', { mentions: [] });
    const r = await during(
      id,
      tx => tx`update messages set data = data || ${json({ literal: [{ at: 0, len: 4 }] })}::jsonb where id = ${id}`,
      () => store.setPreview(id, PREVIEW, 'voir https://e.test/'),
    );
    expect(r).not.toBeNull();
    expect((await stored(id)).data).toEqual({ mentions: [], literal: [{ at: 0, len: 4 }], preview: PREVIEW });
  });

  it('an emoji renamed in a message edited meanwhile: renamed in the edit, not over it', async () => {
    const id = await message('salut :chat:', null);
    await during(
      id,
      tx => tx`update messages set text = 'salut :chat: et :chat: encore' where id = ${id}`,
      () => rewrites.renameEmoji(playing(room({ id: roomId })), 'chat', 'minou'),
    );
    expect((await stored(id)).text).toBe('salut :minou: et :minou: encore');
  });

  it('an emoji renamed in a message whose preview landed meanwhile: the preview kept', async () => {
    const id = await message('vu :chat: https://e.test/', { mentions: [] });
    await during(
      id,
      tx => tx`update messages set data = data || ${json({ preview: PREVIEW })}::jsonb where id = ${id}`,
      () => rewrites.renameEmoji(playing(room({ id: roomId })), 'chat', 'minou'),
    );
    expect(await stored(id)).toEqual({ text: 'vu :minou: https://e.test/', data: { mentions: [], preview: PREVIEW } });
  });
});
