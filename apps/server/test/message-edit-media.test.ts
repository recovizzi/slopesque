// Editing a picture's message (openspec: add-message-edit, « Retirer l'image de son message »), against the built
// server (dist/): a picture without text is editable; its picture taken off within the 5 minutes (never replaced) —
// a chat image deleted for real (its row and its stored file) unless another message still shows it, a sticker only
// detached (the room's library keeps it), a GIF only detached; the message left with a text is a text, left empty the
// line `removed` (« Image retirée »), no longer editable; its replies' quote follows.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import postgres from 'postgres';
import sharp from 'sharp';
import { newCode } from '@slopesque/engines';
import {
  PROTOCOL_VERSION,
  type Ack,
  type Hello,
  type MessageView,
  type RoomState,
  type StickerView,
  type UploadResult,
} from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { nextEvent } from './helpers.js';

const PORT = 23185 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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

/** A new picture each time (one picture per file): its upload for `usage`. */
async function upload(p: Player, usage: 'chat' | 'sticker') {
  const [r, g, b] = [0, 0, 0].map(() => Math.floor(Math.random() * 256)) as [number, number, number];
  const body = await sharp({ create: { width: 64, height: 48, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
  const t = await ask<{ ticket: string; url: string }>(p.s, 'media:ticket', { usage });
  if (!t.ok) throw new Error(t.error);
  const res = (await (
    await fetch(t.value.url, { method: 'POST', headers: { 'x-ticket': t.value.ticket }, body })
  ).json()) as UploadResult;
  if (!res.ok) throw new Error(res.error);
  return res.value;
}

/** `from` sends a picture (`intent`, `body`): the message as the other player got it. */
async function sendPicture(from: Player, to: Player, intent: string, body: object) {
  const got = nextEvent(to.s, 'message', e => e.message.from === from.id && !!e.message.media);
  const r = await ask(from.s, intent, body);
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return (await got).message;
}
/** `p` edits `id`: the answer, and the message as the other player `to` then has it. */
async function edit(p: Player, to: Player, id: number, body: object) {
  const got = nextEvent(to.s, 'message-edited', e => e.message.id === id);
  const r = await ask(p.s, 'chat:edit', { removeMedia: false, id, mentions: [], ...body });
  return { r, edited: r.ok ? await got : null };
}
const GIF = {
  id: 'g1',
  provider: 'giphy',
  url: 'https://media.giphy.com/media/g1/giphy.gif',
  w: 200,
  h: 150,
  title: 'chat',
  original: null,
};

describe.skipIf(!up)('message edit: pictures', () => {
  let a: Player, b: Player, key: string, db: postgres.Sql;
  const players: Player[] = [];
  /** Léa and Hugo, new accounts (the rates of messages and uploads are per account). */
  const pair = async () => {
    a = await player('Léa', key);
    b = await player('Hugo', key);
    players.push(a, b);
  };
  const mediaRow = async (id: string) => (await db`select id from media where id = ${id}`).length === 1;
  const fileServed = async (url: string) => (await fetch(url)).status;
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
    key = execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
      /[A-Z0-9]{4}-[A-Z0-9]{4}/,
    )![0];
  }, 20_000);
  beforeEach(pair);
  afterAll(async () => {
    for (const p of players) p.s.close();
    await db?.end();
    server?.kill();
  });

  it('a picture without text is editable: a text added, then emptied (its picture stays)', async () => {
    const pic = await upload(a, 'chat');
    const m = await sendPicture(a, b, 'chat:media', { text: '', replyTo: null, mediaId: pic.id, mentions: [] });
    let { r, edited } = await edit(a, b, m.id, { text: 'la vue 🏔️' });
    expect(r.ok).toBe(true);
    expect(edited!.message).toMatchObject({ kind: 'media', text: 'la vue 🏔️', media: { kind: 'image', src: pic.url } });
    ({ r, edited } = await edit(a, b, m.id, { text: '' }));
    expect(r.ok).toBe(true);
    expect(edited!.message).toMatchObject({ kind: 'media', text: '', media: { kind: 'image', src: pic.url } });
    expect(edited!.message.editedAt).toBeGreaterThan(0);
  });

  it('an image taken off, no text left: « Image retirée », deleted for real, no longer editable, quoted so', async () => {
    const pic = await upload(a, 'chat');
    const m = await sendPicture(a, b, 'chat:media', { text: '', replyTo: null, mediaId: pic.id, mentions: [] });
    const reply = nextEvent(a.s, 'message', e => e.message.text === 'jolie');
    expect((await ask(b.s, 'chat:send', { text: 'jolie', replyTo: m.id, mentions: [] })).ok).toBe(true);
    const quoted = (await reply).message.reply!;
    expect(quoted.kind).toBe('image');
    expect(quoted.removed).toBe(false);
    expect(await fileServed(pic.url)).toBe(200);
    const { r, edited } = await edit(a, b, m.id, { text: '', removeMedia: true });
    expect(r).toEqual({ ok: true, value: null });
    const after: MessageView = edited!.message;
    expect(after).toMatchObject({ id: m.id, kind: 'removed', text: '', from: a.id, at: m.at });
    expect(after.media).toEqual({
      kind: 'image',
      src: null,
      full: null,
      animated: false,
      frames: 0,
      w: 0,
      h: 0,
      gif: null,
      removed: true,
    });
    expect(after.editedAt).toBeGreaterThan(0);
    expect(edited!.quote).toMatchObject({ id: m.id, kind: 'image', text: '', removed: true, gone: false });
    // the row and the stored file gone
    expect(await mediaRow(pic.id)).toBe(false);
    expect(await fileServed(pic.url)).toBe(404);
    // nothing left to edit
    expect(await ask(a.s, 'chat:edit', { removeMedia: false, id: m.id, text: 'finalement', mentions: [] })).toEqual({
      ok: false,
      error: 'Ce message ne peut pas être modifié.',
    });
    // the history: the line, and the reply's quote
    const chat = ((await ask<RoomState>(b.s, 'room:join', { key, after: null })) as { value: RoomState }).value.chat
      .messages;
    expect(chat.find(x => x.id === m.id)).toMatchObject({ kind: 'removed', media: { removed: true } });
    expect(chat.find(x => x.reply?.id === m.id)?.reply).toMatchObject({ kind: 'image', removed: true });
  });

  it('an image taken off with its text kept: a text message', async () => {
    const pic = await upload(a, 'chat');
    const m = await sendPicture(a, b, 'chat:media', { replyTo: null, mediaId: pic.id, text: 'oups', mentions: [] });
    const { r, edited } = await edit(a, b, m.id, { text: 'oups, pas cette image', removeMedia: true });
    expect(r.ok).toBe(true);
    expect(edited!.message).toMatchObject({ kind: 'text', text: 'oups, pas cette image', media: null });
    expect(edited!.quote).toMatchObject({ kind: 'text', text: 'oups, pas cette image' });
    expect(await mediaRow(pic.id)).toBe(false);
    // still a message of mine within its 5 minutes: editable as a text
    expect((await edit(a, b, m.id, { text: 'oups !' })).r.ok).toBe(true);
  });

  it('the same picture shown by another message is kept', async () => {
    const pic = await upload(a, 'chat');
    const first = await sendPicture(a, b, 'chat:media', { text: '', replyTo: null, mediaId: pic.id, mentions: [] });
    const second = await sendPicture(b, a, 'chat:media', { text: '', replyTo: null, mediaId: pic.id, mentions: [] });
    expect((await edit(a, b, first.id, { text: '', removeMedia: true })).r.ok).toBe(true);
    expect(await mediaRow(pic.id)).toBe(true);
    expect(await fileServed(pic.url)).toBe(200);
    const chat = ((await ask<RoomState>(a.s, 'room:join', { key, after: null })) as { value: RoomState }).value.chat
      .messages;
    expect(chat.find(x => x.id === second.id)?.media).toMatchObject({ kind: 'image', src: pic.url });
  });

  it('a sticker taken off is only detached: the room’s library keeps it', async () => {
    const pic = await upload(a, 'sticker');
    const st = await ask<StickerView>(a.s, 'sticker:add', { mediaId: pic.id, send: false });
    if (!st.ok) throw new Error(st.error);
    const m = await sendPicture(a, b, 'sticker:send', { text: '', replyTo: null, id: st.value.id, mentions: [] });
    const { r, edited } = await edit(a, b, m.id, { text: '', removeMedia: true });
    expect(r.ok).toBe(true);
    expect(edited!.message).toMatchObject({ kind: 'removed', media: { kind: 'sticker', removed: true } });
    expect(await mediaRow(pic.id)).toBe(true);
    expect((await db`select id from stickers where id = ${st.value.id}`).length).toBe(1);
    expect(await fileServed(st.value.src)).toBe(200);
  });

  it('a GIF taken off is detached', async () => {
    const m = await sendPicture(a, b, 'chat:gif', { replyTo: null, gif: GIF, text: 'regarde', mentions: [] });
    const { r, edited } = await edit(a, b, m.id, { text: '', removeMedia: true });
    expect(r.ok).toBe(true);
    expect(edited!.message).toMatchObject({ kind: 'removed', media: { kind: 'gif', src: null, removed: true } });
    const [row] = await db<
      { gif: unknown; media_kind: string }[]
    >`select gif, media_kind from messages where id = ${m.id}`;
    expect(row).toEqual({ gif: null, media_kind: 'gif' });
  });

  it('refuses: a text with nothing to take off, an empty text, another player, after 5 minutes', async () => {
    const got = nextEvent(b.s, 'message', e => e.message.text === 'du texte');
    await ask(a.s, 'chat:send', { replyTo: null, text: 'du texte', mentions: [] });
    const text = (await got).message;
    expect(await ask(a.s, 'chat:edit', { id: text.id, text: 'du texte', removeMedia: true, mentions: [] })).toEqual({
      ok: false,
      error: "Ce message n'a pas d'image à retirer.",
    });
    expect(await ask(a.s, 'chat:edit', { removeMedia: false, id: text.id, text: '', mentions: [] })).toEqual({
      ok: false,
      error: 'Le message ne peut pas être vide.',
    });
    const pic = await upload(a, 'chat');
    const m = await sendPicture(a, b, 'chat:media', { text: '', replyTo: null, mediaId: pic.id, mentions: [] });
    expect(await ask(b.s, 'chat:edit', { id: m.id, text: '', removeMedia: true, mentions: [] })).toEqual({
      ok: false,
      error: 'Tu ne peux modifier que tes messages.',
    });
    await db`update messages set created_at = now() - interval '5 minutes' where id = ${m.id}`;
    expect(await ask(a.s, 'chat:edit', { id: m.id, text: '', removeMedia: true, mentions: [] })).toEqual({
      ok: false,
      error: 'Ce message ne peut plus être modifié.',
    });
    expect(await mediaRow(pic.id)).toBe(true);
  });
});
