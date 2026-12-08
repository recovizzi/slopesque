// Pictures for the tests that run the built server: a file uploaded for a usage, sent in the chat, stickers, and the
// pictures made for the tests (a photo, a BMP, an animated GIF).
import { randomBytes } from 'node:crypto';
import { expect } from 'vitest';
import type { Socket } from 'socket.io-client';
import sharp from 'sharp';
import type { StickerView, UploadResult } from '@slopesque/shared';
import { ask, fakeIp, nextEvent, type Player } from './server.js';

/** This run's address (the server trusts X-Forwarded-For under `TRUST_PROXY`): the download limit counts this run only. */
export const ME = fakeIp();
const FETCH_MS = 15_000;
/** A request that fails loudly (which address) instead of hanging. */
export const load = (url: string, init: RequestInit = {}) =>
  fetch(url, {
    ...init,
    headers: { 'x-forwarded-for': ME, ...init.headers },
    signal: AbortSignal.timeout(FETCH_MS),
  }).catch((e: Error) => {
    throw new Error(`${url}: ${e.message}`);
  });

/** `body` uploaded for `usage` with a ticket: the server's answer. */
export async function send(s: Socket, usage: string, body: Buffer, type = 'image/png') {
  const t = await ask<{ ticket: string; url: string }>(s, 'media:get-ticket', { usage });
  if (!t.ok) throw new Error(t.error);
  const r = await load(t.value.url, {
    method: 'POST',
    headers: { 'x-ticket': t.value.ticket, 'content-type': type },
    body,
  });
  return (await r.json()) as UploadResult;
}

/** A new picture each time: its upload for `usage`. */
export async function upload(p: Player, usage: 'chat' | 'sticker' | 'emoji' | 'proposal') {
  const [r, g, b] = [0, 0, 0].map(() => Math.floor(Math.random() * 256)) as [number, number, number];
  const body = await sharp({ create: { width: 64, height: 48, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
  const res = await send(p.s, usage, body);
  if (!res.ok) throw new Error(res.error);
  return res.value;
}

export async function sticker(p: Player) {
  const r = await ask<StickerView>(p.s, 'sticker:add', { mediaId: (await upload(p, 'sticker')).id, send: false });
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

/** Sent in the chat: the message as its room got it. */
export async function postMedia(s: Socket, mediaId: string, text = '') {
  const got = nextEvent(s, 'message-added', e => !!e.message.media);
  const r = await ask(s, 'chat:send-image', { text, replyTo: null, mediaId, mentions: [] });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return (await got).message;
}

/** A photo-like picture, new each time: soft colour fields and fine noise. */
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
