// The picture tests' harness over the real server (openspec: update-image-formats, fix-apng): a server of its own, a
// room, players; a file uploaded for a usage, sent in the chat; pictures made for the tests (a photo, a BMP, a GIF).
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { expect } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import sharp from 'sharp';
import { newCode } from '@slopesque/engines';
import { PROTOCOL_VERSION, type Ack, type RoomState, type UploadResult } from '@slopesque/shared';
import { nextEvent } from './helpers.js';

export const OFFSET = Number(process.env.TEST_PORT_OFFSET ?? 0);
export const up = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});
export const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
/** This run's address (the server trusts X-Forwarded-For): the download limit counts this run only. */
export const ME = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;
/** A request that fails loudly (which address) instead of hanging. */
export const load = (url: string, init: RequestInit = {}) =>
  fetch(url, {
    ...init,
    headers: { 'x-forwarded-for': ME, ...init.headers },
    signal: AbortSignal.timeout(15_000),
  }).catch((e: Error) => {
    throw new Error(`${url}: ${e.message}`);
  });

/** A server of its own (`extra`: its environment), a room, and a new player each time (the upload limit is his). */
export async function start(port: number, extra: Record<string, string> = {}) {
  const url = `http://localhost:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    PUBLIC_URL: url,
    LOG_LEVEL: 'warn',
    TRUST_PROXY: 'true',
    CODE_ATTEMPTS_PER_MINUTE: '1000', // a new player (a new code) for each test
    ...extra,
  };
  const server: ChildProcess = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${url}/api/health`)).ok) break;
    } catch {
      /* starting */
    }
    await new Promise(r => setTimeout(r, 200));
  }
  const key = execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
    /[A-Z0-9]{4}-[A-Z0-9]{4}/,
  )![0];
  const sockets: Socket[] = [];
  const player = async () => {
    const s = io(url, {
      auth: { code: newCode(), protocol: PROTOCOL_VERSION, version: '0.1.0' },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    sockets.push(s);
    await new Promise(r => s.once('hello', r));
    await ask<RoomState>(s, 'room:join', { key, after: null });
    return s;
  };
  const stop = () => {
    for (const s of sockets) s.close();
    server.kill();
  };
  return { url, player, stop };
}

export async function send(s: Socket, usage: string, body: Buffer, type = 'image/png') {
  const t = await ask<{ ticket: string; url: string }>(s, 'media:ticket', { usage });
  if (!t.ok) throw new Error(t.error);
  const r = await load(t.value.url, {
    method: 'POST',
    headers: { 'x-ticket': t.value.ticket, 'content-type': type },
    body,
  });
  return (await r.json()) as UploadResult;
}
/** Sent in the chat: the message as its room got it. */
export async function post(s: Socket, mediaId: string, text = '') {
  const got = nextEvent(s, 'message', e => !!e.message.media);
  const r = await ask(s, 'chat:media', { text, replyTo: null, mediaId, mentions: [] });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return (await got).message;
}
/** A photo-like picture, new each time (one copy per file): soft colour fields and fine noise. */
export async function photo(w: number, h: number) {
  const base = await sharp(randomBytes(12 * 8 * 3), { raw: { width: 12, height: 8, channels: 3 } })
    .resize(w, h)
    .raw()
    .toBuffer();
  const noise = randomBytes(w * h * 3);
  for (let i = 0; i < base.length; i++) base[i] = Math.max(0, Math.min(255, base[i]! + (noise[i]! % 40) - 20));
  return sharp(base, { raw: { width: w, height: h, channels: 3 } });
}
/** A 24-bit BMP, written by hand (sharp writes none). */
export function bmp(w: number, h: number) {
  const row = Math.ceil((w * 3) / 4) * 4,
    b = Buffer.alloc(54 + row * h);
  b.write('BM', 0);
  b.writeUInt32LE(b.length, 2);
  b.writeUInt32LE(54, 10);
  b.writeUInt32LE(40, 14);
  b.writeInt32LE(w, 18);
  b.writeInt32LE(h, 22);
  b.writeUInt16LE(1, 26);
  b.writeUInt16LE(24, 28);
  b.fill(Math.floor(Math.random() * 256), 54);
  return b;
}
/** An animated GIF of `frames` pictures, new each time. */
export async function animated(w = 120, h = 90, frames = 6) {
  const data = Buffer.alloc(w * h * 3 * frames);
  const seed = Math.floor(Math.random() * 256);
  // each picture unlike the one before (the GIF encoder merges two alike in a row)
  for (let f = 0; f < frames; f++) data.fill((seed + f * 37) % 256, f * w * h * 3, (f + 1) * w * h * 3);
  return sharp(data, { raw: { width: w, height: h * frames, channels: 3, pageHeight: h } })
    .gif({ delay: 100 })
    .toBuffer();
}
