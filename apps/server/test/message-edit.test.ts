// Editing my message (openspec: add-message-edit), against the built server (dist/): the author only, within 5 minutes
// of sending by the server's clock (the message's time moved back in the database), as many times as wanted; the
// mentions checked again; everyone gets the message in its place and the new quote of its replies; the history and a
// join with the device's messages hold the edited version, even past the last 30 refreshed.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import postgres from 'postgres';
import { newCode } from '@slopesque/engines';
import {
  mentionsOf,
  PROTOCOL_VERSION,
  type Ack,
  type Hello,
  type MessageView,
  type RoomState,
} from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { nextEvent } from './helpers.js';

const PORT = 23186 + Number(process.env.TEST_PORT_OFFSET ?? 0),
  URL = `http://localhost:${PORT}`;
const up = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});
const env = {
  ...process.env,
  PORT: String(PORT),
  PUBLIC_URL: URL,
  LOG_LEVEL: 'warn',
  CODE_ATTEMPTS_PER_MINUTE: '1000',
};
let server: ChildProcess | null = null;
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
const newRoom = () =>
  execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
    /[A-Z0-9]{4}-[A-Z0-9]{4}/,
  )![0];

async function player(name: string, key: string) {
  const s = io(URL, {
    auth: { code: newCode(), protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  const hello = await new Promise<Hello>(r => s.once('hello', r));
  await ask(s, 'profile:update', { name });
  await ask<RoomState>(s, 'room:join', { key, after: null });
  return { s, id: hello.account.id };
}
type Player = Awaited<ReturnType<typeof player>>;

/** `from` sends `text`: the message as the other player got it. */
async function send(from: Player, to: Player, text: string, extra: object = {}) {
  const got = nextEvent(to.s, 'message', e => e.message.text === text);
  expect((await ask(from.s, 'chat:send', { replyTo: null, text, mentions: [], ...extra })).ok).toBe(true);
  return (await got).message;
}
const edit = (p: Player, id: number, text: string, mentions: unknown = []) =>
  ask(p.s, 'chat:edit', { removeMedia: false, id, text, mentions });
/** The room as `p` gets it when joining again (the history), `after`: with the device's last message. */
const join = async (p: Player, key: string, after?: number) =>
  ((await ask<RoomState>(p.s, 'room:join', { key, after: after ?? null })) as { value: RoomState }).value;

describe.skipIf(!up)('message edit', () => {
  let a: Player, b: Player, key: string, db: postgres.Sql;
  const players: Player[] = [];
  /** Léa and Hugo, new accounts in the room: the messages' rate is per account (10 in 10 s, sends and edits alike). */
  const pair = async () => {
    a = await player('Léa', key);
    b = await player('Hugo', key);
    players.push(a, b);
  };
  /** The message's server time moved back by `ms` (the server's clock, as if it were sent that long ago). */
  const sentAgo = (id: number, ms: number) =>
    db`update messages set created_at = now() - make_interval(secs => ${ms / 1000}) where id = ${id}`;
  beforeAll(async () => {
    server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`${URL}/api/health`)).ok) break;
      } catch {
        /* starting */
      }
      await new Promise(r => setTimeout(r, 200));
    }
    db = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
    key = newRoom();
  }, 20_000);
  beforeEach(pair);
  afterAll(async () => {
    for (const p of players) p.s.close();
    await db?.end();
    server?.kill();
  });

  it('the author edits her message, as many times as she wants: everyone gets it in its place', async () => {
    const m = await send(a, b, 'on jou ?');
    expect(m.editedAt).toBeNull();
    let got = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    expect(await edit(a, m.id, 'on joue ?')).toEqual({ ok: true, value: null });
    const first = (await got).message;
    expect(first).toMatchObject({ id: m.id, text: 'on joue ?', from: a.id, at: m.at });
    expect(first.editedAt).toBeGreaterThanOrEqual(m.at);
    got = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    expect((await edit(a, m.id, 'on joue ce soir ?')).ok).toBe(true);
    expect((await got).message.text).toBe('on joue ce soir ?');
    // the history holds the last version only, with its edit's time
    const again = (await join(b, key)).chat.messages.find(x => x.id === m.id)!;
    expect(again.text).toBe('on joue ce soir ?');
    expect(again.editedAt).toBeGreaterThanOrEqual(first.editedAt!);
  });

  it('refuses another player, an empty text, a message gone or of no room', async () => {
    const m = await send(a, b, 'à moi');
    expect(await edit(b, m.id, 'à Hugo')).toEqual({ ok: false, error: 'Tu ne peux modifier que tes messages.' });
    expect(await edit(a, m.id, '   ')).toEqual({ ok: false, error: 'Le message ne peut pas être vide.' });
    expect(await edit(a, 999_999_999, 'rien')).toEqual({ ok: false, error: "Ce message n'existe plus." });
    expect((await edit(a, m.id, 'x'.repeat(501))).ok).toBe(false);
  });

  it('edits share the rate of sending', async () => {
    const m = await send(a, b, 'un');
    for (let i = 0; i < 9; i++) expect((await edit(a, m.id, `un ${i}`)).ok).toBe(true);
    expect(await edit(a, m.id, 'de trop')).toEqual({ ok: false, error: 'Doucement : trop de messages.' });
    expect(await ask(a.s, 'chat:send', { replyTo: null, text: 'de trop', mentions: [] })).toEqual({
      ok: false,
      error: 'Doucement : trop de messages.',
    });
  });

  it('the same text and mentions change nothing: no edit time', async () => {
    const m = await send(a, b, 'pareil');
    expect((await edit(a, m.id, '  pareil  ')).ok).toBe(true); // trimmed: the same text
    expect((await join(a, key)).chat.messages.find(x => x.id === m.id)!.editedAt).toBeNull();
  });

  it('within 5 minutes of sending by the server’s clock, never after', async () => {
    const m = await send(a, b, 'bientôt trop tard');
    await sentAgo(m.id, 4 * 60_000 + 50_000); // 4 min 50 s ago
    expect((await edit(a, m.id, 'encore à temps')).ok).toBe(true);
    await sentAgo(m.id, 5 * 60_000); // 5 min ago (and a little more by the time it is checked)
    expect(await edit(a, m.id, 'trop tard')).toEqual({ ok: false, error: 'Ce message ne peut plus être modifié.' });
    expect((await join(a, key)).chat.messages.find(x => x.id === m.id)!.text).toBe('encore à temps');
  });

  it('checks the mentions again: one added, one removed, a stranger refused', async () => {
    const m = await send(a, b, 'on joue ?');
    let got = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    expect((await edit(a, m.id, 'on joue @Hugo ?', [{ id: b.id, at: 8 }])).ok).toBe(true);
    expect(mentionsOf((await got).message.data)).toEqual([{ id: b.id, at: 8, len: 5 }]);
    got = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    expect((await edit(a, m.id, 'on joue Hugo ?')).ok).toBe(true);
    expect(mentionsOf((await got).message.data)).toEqual([]);
    const stranger = [{ id: '00000000-0000-4000-8000-000000000000', at: 0 }];
    expect(await edit(a, m.id, '@Zoé ?', stranger)).toEqual({ ok: false, error: "Ce joueur n'est pas dans le salon." });
  });

  it('sends the new quote of its replies, and the history quotes the new text', async () => {
    const m = await send(a, b, 'qui vient ?');
    const reply = await send(b, a, 'moi', { replyTo: m.id });
    expect(reply.reply?.text).toBe('qui vient ?');
    const got = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    expect((await edit(a, m.id, 'qui vient, @Hugo ?', [{ id: b.id, at: 11 }])).ok).toBe(true);
    const e = await got;
    expect(e.quote).toEqual({
      id: m.id,
      from: a.id,
      text: 'qui vient, @Hugo ?',
      kind: 'text',
      gone: false,
      expired: false,
      removed: false,
      mentions: [{ id: b.id, at: 11, len: 5 }],
    });
    const again = (await join(b, key)).chat.messages.find((x: MessageView) => x.id === reply.id)!;
    expect(again.reply).toEqual(e.quote);
  });

  it('a join with the device’s messages refreshes every message of the 5 minutes before its last one', async () => {
    const other = newRoom();
    await join(a, other);
    await join(b, other);
    const [room] = await db<{ id: string }[]>`select id from rooms where key = ${other}`;
    // an hour ago: 10 messages the device keeps as they are
    await db`insert into messages (room_id, author_id, kind, text, created_at)
      select ${room!.id}, ${b.id}, 'text', 'vieux ' || i, now() - interval '1 hour' from generate_series(1, 10) i`;
    const m = await send(a, b, 'avant les autres');
    const reply = await send(b, a, 'réponse', { replyTo: m.id });
    // then 40 more at once (more than the 30 refreshed), straight into the database
    await db`insert into messages (room_id, author_id, kind, text)
      select ${room!.id}, ${b.id}, 'text', 'n° ' || i from generate_series(1, 40) i`;
    const last = (await join(b, other)).chat.messages.at(-1)!.id;
    expect((await edit(a, m.id, 'modifié hors ligne')).ok).toBe(true);
    const page = (await join(b, other, last)).chat;
    expect(page.since).toBe(m.id - 1); // the old ones kept by the device, everything from `m` on refreshed
    expect(page.messages.find(x => x.id === m.id)?.text).toBe('modifié hors ligne');
    expect(page.messages.find(x => x.id === reply.id)?.reply?.text).toBe('modifié hors ligne');
  });
});
