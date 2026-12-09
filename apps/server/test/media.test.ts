// Pictures over the real server: one copy per (usage, file), the old profile photo deleted at once, GIFs without a key.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import sharp from 'sharp';
import type { GifPage, SequencedEvent, UploadResult } from '@slopesque/shared';
import { ask, dbUp, dial, greeted, nextEvent, startServer, type Server } from './support/server.js';
import { send } from './support/media.js';

let srv: Server;
const png = (r: number, g: number, b: number, w = 900, h = 600) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();

describe.skipIf(!dbUp)('pictures', () => {
  let s: Socket;
  beforeAll(async () => {
    // no GIF key: the window says why
    srv = await startServer({ env: { KLIPY_API_KEY: '', GIPHY_API_KEY: '', KLIPY_API_KEY_WITH_AD: '' } });
    const me = await srv.player({ join: await srv.room() });
    expect(me.state).not.toBeNull(); // joined
    s = me.s;
  });
  afterAll(() => srv?.stop());

  it('converts by usage, keeps one copy per file and usage', async () => {
    const file = await png(
      ...([0, 0, 0].map(() => Math.floor(Math.random() * 256)) as [number, number, number]),
      2400,
      1600,
    ); // new each run (one copy per file)
    const a = await send(s, 'chat', file),
      b = await send(s, 'chat', file),
      c = await send(s, 'sticker', file);
    if (!a.ok || !b.ok || !c.ok) throw new Error('upload failed');
    expect(a.value.id).toBe(b.value.id);
    expect(c.value.id).not.toBe(a.value.id);
    expect([a.value.w, a.value.h]).toEqual([800, 533]); // the version shown (its large one: image-formats.test.ts)
    expect(Math.max(c.value.w, c.value.h)).toBe(320);
    const img = await fetch(a.value.url);
    expect(img.headers.get('content-type')).toBe('image/webp');
    expect(img.headers.get('cache-control')).toMatch(/immutable/);
    const msg = nextEvent(s, 'message-added');
    expect((await ask(s, 'chat:send-image', { text: '', replyTo: null, mediaId: a.value.id, mentions: [] })).ok).toBe(
      true,
    );
    const m = (await msg) as Extract<SequencedEvent, { type: 'message-added' }>;
    expect(m.message.media).toMatchObject({ kind: 'image', src: a.value.url });
  });

  it('any size is taken and compressed to the weight of its usage (noise: the hardest to compress)', async () => {
    const w = 4000,
      h = 3000, // under 50 MB as a PNG (the most the server takes)
      noise = randomBytes(w * h * 3);
    const big = await sharp(noise, { raw: { width: w, height: h, channels: 3 } })
      .png({ compressionLevel: 1 })
      .toBuffer();
    expect(big.length).toBeGreaterThan(15 * 1024 * 1024);
    const sizes: Record<string, number> = {};
    const other = dial(srv.URL); // its own upload limit
    await greeted(other);
    for (const usage of ['chat', 'sticker', 'emoji', 'photo']) {
      const r = await send(other, usage, big);
      if (!r.ok) throw new Error(r.error);
      sizes[usage] = (await (await fetch(r.value.url)).arrayBuffer()).byteLength;
    }
    expect(sizes.chat!).toBeLessThanOrEqual(150_000);
    expect(sizes.sticker!).toBeLessThanOrEqual(90_000);
    expect(sizes.emoji!).toBeLessThanOrEqual(24_000);
    expect(sizes.photo!).toBeLessThanOrEqual(32_000);
    other.close();
  }, 120_000); // four conversions of a picture over 15 MB

  it('an upload is good only for the usage of its ticket; a ticket is used once', async () => {
    const r = await send(s, 'photo', await png(1, 2, 3));
    if (!r.ok) throw new Error(r.error);
    expect((await ask(s, 'chat:send-image', { text: '', replyTo: null, mediaId: r.value.id, mentions: [] })).ok).toBe(
      false,
    );
    const t = await ask<{ ticket: string; url: string }>(s, 'media:get-ticket', { usage: 'chat' });
    if (!t.ok) throw new Error(t.error);
    const once = async () =>
      (await (
        await fetch(t.value.url, { method: 'POST', headers: { 'x-ticket': t.value.ticket }, body: await png(9, 9, 9) })
      ).json()) as UploadResult;
    expect((await once()).ok).toBe(true);
    expect(await once()).toMatchObject({ ok: false, error: 'Envoi expiré : réessaie.' });
  });

  it('a replaced photo is deleted at once; a removed photo brings the letter back', async () => {
    const first = await send(s, 'photo', await png(10, 120, 200)),
      second = await send(s, 'photo', await png(200, 120, 10));
    if (!first.ok || !second.ok) throw new Error('upload failed');
    const member = () => nextEvent(s, 'member') as Promise<Extract<SequencedEvent, { type: 'member' }>>;
    let ev = member();
    await ask(s, 'photo:set', { mediaId: first.value.id });
    expect((await ev).member.photo).toBe(first.value.url);
    ev = member();
    await ask(s, 'photo:set', { mediaId: second.value.id });
    expect((await ev).member.photo).toBe(second.value.url);
    expect((await fetch(first.value.url)).status).toBe(404);
    ev = member();
    await ask(s, 'photo:set', { mediaId: null });
    expect((await ev).member.photo).toBeNull();
    expect((await fetch(second.value.url)).status).toBe(404);
  });

  it('stickers: added, sent, removed (deleted with their picture)', async () => {
    const r = await send(s, 'sticker', await png(30, 200, 90, 300, 300));
    if (!r.ok) throw new Error(r.error);
    const st = nextEvent(s, 'stickers');
    await ask(s, 'sticker:add', { mediaId: r.value.id, send: true });
    const list = ((await st) as Extract<SequencedEvent, { type: 'stickers' }>).stickers;
    expect(list[0]?.src).toBe(r.value.url);
    const gone = nextEvent(s, 'stickers');
    await ask(s, 'sticker:remove', { id: list[0]!.id });
    expect(((await gone) as Extract<SequencedEvent, { type: 'stickers' }>).stickers).toHaveLength(0);
    expect((await fetch(r.value.url)).status).toBe(404);
  });

  it('GIFs without a key: the reason, no crash', async () => {
    const r = await ask<GifPage>(s, 'gif:search', { query: 'bravo', page: 0, provider: null });
    expect(r).toMatchObject({ ok: true, value: { items: [], error: 'no-key' } });
  });
});
