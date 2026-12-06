// The Texte riche tests' harness (openspec: add-richtext-app): the built server on its port, players joined to a room,
// pictures and stickers uploaded, a document posted or refused.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { expect } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import sharp from 'sharp';
import { newCode } from '@slopesque/engines';
import {
  PROTOCOL_VERSION,
  type Ack,
  type Hello,
  type RichDoc,
  type RoomState,
  type StickerView,
  type UploadResult,
} from '@slopesque/shared';
import { nextEvent } from './helpers.js';
import { net10 } from './richtext-fixtures.js';

export const dbUp = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});

export function harness(base: number) {
  const PORT = base + Number(process.env.TEST_PORT_OFFSET ?? 0),
    URL = `http://localhost:${PORT}`;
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
    const code = newCode();
    const s = io(URL, {
      auth: { code, protocol: PROTOCOL_VERSION, version: '0.1.0' },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: { 'x-forwarded-for': net10() },
    });
    const hello = await new Promise<Hello>(r => s.once('hello', r));
    await ask(s, 'profile:update', { name });
    const j = await ask<RoomState>(s, 'room:join', { key, after: null });
    if (!j.ok) throw new Error(j.error);
    return { s, code, id: hello.account.id, last: j.value.chat.messages.at(-1)?.id ?? 0 };
  }
  type Player = Awaited<ReturnType<typeof player>>;

  /** A new picture each time: its upload for `usage`. */
  async function upload(p: Player, usage: 'chat' | 'sticker' | 'emoji' | 'proposal') {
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
  async function sticker(p: Player) {
    const r = await ask<StickerView>(p.s, 'sticker:add', { mediaId: (await upload(p, 'sticker')).id, send: false });
    if (!r.ok) throw new Error(r.error);
    return r.value;
  }
  /** `from` sends `d`: the message as `to` got it. */
  async function post(from: Player, to: Player, d: RichDoc) {
    const got = nextEvent(to.s, 'message', e => e.message.kind === 'doc' && e.message.from === from.id);
    const r = await ask<{ id: number }>(from.s, 'doc:post', { doc: d });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    const m = (await got).message;
    expect(m.id).toBe((r as { value: { id: number } }).value.id);
    return m;
  }
  const refused = async (pl: Player, d: unknown) => {
    const r = await ask(pl.s, 'doc:post', { doc: d });
    expect(r.ok).toBe(false);
    return (r as { error: string }).error;
  };
  /** The server started (its health answered). */
  async function start() {
    server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`${URL}/api/health`)).ok) break;
      } catch {
        /* starting */
      }
      await new Promise(r => setTimeout(r, 200));
    }
  }
  const stop = () => server?.kill();
  return { URL, env, ask, newRoom, player, upload, sticker, post, refused, start, stop };
}
export type Harness = ReturnType<typeof harness>;
export type Player = Awaited<ReturnType<Harness['player']>>;
