// Picture formats over the real server (openspec: update-image-formats): read by their bytes (HEIC, BMP, TIFF, AVIF
// taken; SVG, PDF refused by name; a broken file unreadable; a renamed file read for what it is), HEIC turned off by
// IMAGES_HEIC=false (a second server), a chat image's two versions and their weights (and none for a small picture),
// the download (WebP, PNG, GIF and the refusals) and both files deleted when the picture is taken off its message.
// photo.heic: made for these tests with pillow-heif (libheif + x265), a 320 × 240 drawing — no one's photo.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import sharp from 'sharp';
import { newCode } from '@slopesque/engines';
import {
  LIMITS,
  PROTOCOL_VERSION,
  type Ack,
  type MessageView,
  type RoomState,
  type UploadResult,
} from '@slopesque/shared';
import { nextEvent } from './helpers.js';

const OFFSET = Number(process.env.TEST_PORT_OFFSET ?? 0);
const up = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});
const HEIC = readFileSync(new URL('./fixtures/photo.heic', import.meta.url));
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
/** This run's address (the server trusts X-Forwarded-For): the download limit counts this run only. */
const ME = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;
/** A request that fails loudly (which address) instead of hanging. */
const load = (url: string, init: RequestInit = {}) =>
  fetch(url, {
    ...init,
    headers: { 'x-forwarded-for': ME, ...init.headers },
    signal: AbortSignal.timeout(15_000),
  }).catch((e: Error) => {
    throw new Error(`${url}: ${e.message}`);
  });

/** A server of its own (`extra`: its environment), a room, and a new player each time (the upload limit is his). */
async function start(port: number, extra: Record<string, string> = {}) {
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

async function send(s: Socket, usage: string, body: Buffer, type = 'image/png') {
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
async function post(s: Socket, mediaId: string, text = '') {
  const got = nextEvent(s, 'message', e => !!e.message.media);
  const r = await ask(s, 'chat:media', { text, replyTo: null, mediaId, mentions: [] });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return (await got).message;
}
/** A photo-like picture, new each time (one copy per file): soft colour fields and fine noise. */
async function photo(w: number, h: number) {
  const base = await sharp(randomBytes(12 * 8 * 3), { raw: { width: 12, height: 8, channels: 3 } })
    .resize(w, h)
    .raw()
    .toBuffer();
  const noise = randomBytes(w * h * 3);
  for (let i = 0; i < base.length; i++) base[i] = Math.max(0, Math.min(255, base[i]! + (noise[i]! % 40) - 20));
  return sharp(base, { raw: { width: w, height: h, channels: 3 } });
}
/** A 24-bit BMP, written by hand (sharp writes none). */
function bmp(w: number, h: number) {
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
async function animated(w = 120, h = 90, frames = 6) {
  const data = Buffer.alloc(w * h * 3 * frames);
  const seed = Math.floor(Math.random() * 256);
  // each picture unlike the one before (the GIF encoder merges two alike in a row)
  for (let f = 0; f < frames; f++) data.fill((seed + f * 37) % 256, f * w * h * 3, (f + 1) * w * h * 3);
  return sharp(data, { raw: { width: w, height: h * frames, channels: 3, pageHeight: h } })
    .gif({ delay: 100 })
    .toBuffer();
}

describe.skipIf(!up)('picture formats', () => {
  let srv: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    srv = await start(23184 + OFFSET);
  }, 30_000);
  afterAll(() => srv?.stop());

  it('takes HEIC, BMP, TIFF, AVIF and a renamed PNG, read by their bytes', async () => {
    const s = await srv.player();
    const heic = await send(s, 'chat', HEIC, 'image/heic');
    expect(heic).toMatchObject({ ok: true, value: { w: 320, h: 240 } });
    const tiff = await (await photo(300, 200)).tiff().toBuffer();
    const avif = await (await photo(300, 200)).avif().toBuffer();
    for (const [body, type] of [
      [bmp(64, 48), 'image/bmp'],
      [tiff, 'image/tiff'],
      [avif, 'image/avif'],
      [await (await photo(300, 200)).png().toBuffer(), 'image/jpeg'], // a PNG named photo.jpg
    ] as const)
      expect(await send(s, 'chat', body, type), type).toMatchObject({ ok: true });
    const pic = await load(heic.ok ? heic.value.url : '');
    expect(pic.headers.get('content-type')).toBe('image/webp');
    expect(
      Buffer.from(await pic.arrayBuffer())
        .subarray(8, 12)
        .toString(),
    ).toBe('WEBP');
  }, 30_000);

  it('refuses SVG everywhere, PDF, by name; a broken file is unreadable', async () => {
    const s = await srv.player();
    const svg = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>');
    const named = 'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC.';
    for (const usage of ['chat', 'emoji', 'sticker', 'photo'])
      expect(await send(s, usage, svg, 'image/svg+xml'), usage).toEqual({ ok: false, error: named });
    expect(await send(s, 'chat', Buffer.from('%PDF-1.7\n%âãÏÓ\n1 0 obj'))).toEqual({
      ok: false,
      error: 'Format non pris en charge (PDF) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC.',
    });
    const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(5000)]);
    expect(await send(s, 'chat', broken)).toEqual({ ok: false, error: "Ce fichier n'est pas une image lisible." });
    expect(await send(s, 'chat', Buffer.from('bonjour, pas une image du tout'))).toEqual({
      ok: false,
      error: "Ce fichier n'est pas une image lisible.",
    });
  });

  it('a chat image: shown at 800 px (150 kB at most), large at 2048 px (700 kB at most); a small one, one version', async () => {
    const s = await srv.player();
    const big = await send(s, 'chat', await (await photo(4000, 3000)).jpeg({ quality: 92 }).toBuffer());
    if (!big.ok) throw new Error(big.error);
    expect([big.value.w, big.value.h]).toEqual([800, 600]);
    const m = await post(s, big.value.id);
    expect(m.media).toMatchObject({ kind: 'image', src: big.value.url, full: `${big.value.url}/full` });
    const shown = Buffer.from(await (await load(big.value.url)).arrayBuffer()),
      full = Buffer.from(await (await load(m.media!.full!)).arrayBuffer());
    expect(shown.length).toBeLessThanOrEqual(150_000);
    expect(full.length).toBeLessThanOrEqual(700_000);
    expect(await sharp(full).metadata()).toMatchObject({ format: 'webp', width: 2048, height: 1536 });
    // sent again: the same picture, both versions
    const again = await send(s, 'chat', await sharp(full).png().toBuffer());
    expect(again.ok).toBe(true);
    const small = await send(s, 'chat', await (await photo(600, 400)).png().toBuffer());
    if (!small.ok) throw new Error(small.error);
    expect((await post(s, small.value.id)).media).toMatchObject({ src: small.value.url, full: null, w: 600, h: 400 });
    expect((await load(`${small.value.url}/full`)).status).toBe(404);
    // a sticker has one version
    const st = await send(s, 'sticker', await (await photo(1000, 1000)).png().toBuffer());
    expect(st).toMatchObject({ ok: true, value: { w: 320, h: 320 } });
  }, 60_000);

  it('downloads: WebP as kept, PNG of a still picture, GIF of an animation; the refusals in clear', async () => {
    const s = await srv.player();
    const still = await send(s, 'chat', await (await photo(3000, 2000)).jpeg().toBuffer());
    const anim = await send(s, 'chat', await animated());
    const long = await send(s, 'chat', await animated(40, 30, LIMITS.gifFrames + 1));
    if (!still.ok || !anim.ok || !long.ok) throw new Error('upload failed');
    // the message says which is animated and its pictures (the viewer offers GIF or PNG, a GIF up to 60 pictures)
    expect((await post(s, still.value.id)).media).toMatchObject({ animated: false, frames: 1 });
    expect((await post(s, anim.value.id)).media).toMatchObject({ animated: true, frames: 6, full: null });
    expect((await post(s, long.value.id)).media).toMatchObject({ animated: true, frames: 61 });
    const get = (u: { value: { url: string } }, as: string) => load(`${u.value.url}/download?as=${as}`);
    const webp = await load(`${still.value.url}/download?as=webp`, { headers: { origin: 'chrome-extension://x' } });
    expect(webp.headers.get('access-control-expose-headers')).toMatch(/Content-Disposition/i); // read by the panel
    expect(webp.headers.get('content-disposition')).toBe(`attachment; filename="slopesque-${still.value.id}.webp"`);
    expect(await sharp(Buffer.from(await webp.arrayBuffer())).metadata()).toMatchObject({
      format: 'webp',
      width: 2048,
    });
    const png = await get(still, 'png');
    expect(png.headers.get('content-type')).toBe('image/png');
    expect(png.headers.get('content-disposition')).toBe(`attachment; filename="slopesque-${still.value.id}.png"`);
    expect(await sharp(Buffer.from(await png.arrayBuffer())).metadata()).toMatchObject({ format: 'png', width: 2048 });
    const gif = await get(anim, 'gif');
    expect(gif.headers.get('content-type')).toBe('image/gif');
    expect(await sharp(Buffer.from(await gif.arrayBuffer()), { animated: true }).metadata()).toMatchObject({
      format: 'gif',
      pages: 6,
    });
    const refused = async (r: Response, text: string) => {
      expect(r.status).toBe(400);
      expect(await r.text()).toBe(text);
      expect(r.headers.get('content-disposition')).toBeNull();
    };
    await refused(await get(anim, 'png'), 'Cette image est animée : télécharge-la en GIF ou en WebP.');
    await refused(await get(still, 'gif'), "Cette image n'est pas animée : télécharge-la en PNG ou en WebP.");
    await refused(await get(still, 'avif'), 'Format de téléchargement inconnu : webp, png ou gif.');
    await refused(
      await get(long, 'gif'),
      'Animation trop longue pour un GIF (61 images, 60 au plus) : télécharge-la en WebP.',
    );
    expect((await load(`${srv.url}/media/00000000-0000-0000-0000-000000000000/download?as=webp`)).status).toBe(404);
    // 30 a minute per address (the server converts on the way)
    let last: Response | null = null;
    for (let i = 0; i < 31 && last?.status !== 429; i++) last = await get(still, 'webp');
    expect(last!.status).toBe(429);
    expect(await last!.text()).toBe('Doucement : trop de téléchargements, attends une minute.');
  }, 30_000);

  it('a picture taken off its message: both versions deleted', async () => {
    const s = await srv.player();
    const pic = await send(s, 'chat', await (await photo(3000, 2000)).jpeg().toBuffer());
    if (!pic.ok) throw new Error(pic.error);
    const m: MessageView = await post(s, pic.value.id, 'la vue');
    expect((await load(m.media!.full!)).status).toBe(200);
    const r = await ask(s, 'chat:edit', { id: m.id, text: 'la vue', mentions: [], removeMedia: true });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    expect((await load(pic.value.url)).status).toBe(404);
    expect((await load(m.media!.full!)).status).toBe(404);
  }, 30_000);
});

describe.skipIf(!up)('HEIC turned off', () => {
  let srv: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    srv = await start(23183 + OFFSET, { IMAGES_HEIC: 'false' });
  }, 30_000);
  afterAll(() => srv?.stop());

  it('refuses a HEIC, even one already stored; the formats named without it', async () => {
    const s = await srv.player();
    expect(await send(s, 'chat', HEIC, 'image/heic')).toEqual({
      ok: false,
      error: 'Les images HEIC sont désactivées sur ce serveur.',
    });
    expect(await send(s, 'chat', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toEqual({
      ok: false,
      error: 'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF ou AVIF.',
    });
  });
});
