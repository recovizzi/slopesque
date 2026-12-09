// Picture formats over the real server (openspec: update-image-formats, fix-apng): read by their bytes (HEIC, BMP,
// TIFF, AVIF taken; SVG, PDF refused by name; a broken file unreadable; a renamed file read for what it is), HEIC turned
// off by IMAGES_HEIC=false (a second server), a chat image's two versions and their weights (and none for a small
// picture), the download (WebP as kept — an animation whole —, PNG, GIF and the refusals) and both files deleted when
// the picture is taken off its message; an APNG kept animated (apng-writer.ts), its default image as a profile photo,
// a broken one refused, one too large to compose refused in clear; pictures sent all at once all converted (in turn).
// photo.heic: made for these tests with pillow-heif (libheif + x265), a 320 × 240 drawing — no one's photo.
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { IMAGE_ERRORS, LIMITS, type MessageView } from '@slopesque/shared';
import { APNG_TOO_BIG } from '../src/media/formats.js';
import { plain, scene, SCENE_DELAYS, writeApng, type Chunk } from './support/apng-writer.js';
import { ask, dbUp, startServer } from './support/server.js';
import { animated, bmp, load, photo, postMedia as post, send } from './support/media.js';

/** A server of its own (`extra`: its environment; the downloads are counted per address, the tests' own) and its room. */
async function start(extra: Record<string, string> = {}) {
  const srv = await startServer({ env: { TRUST_PROXY: 'true', ...extra } });
  const key = await srv.room();
  return { ...srv, player: async () => (await srv.player({ join: key })).s };
}

const HEIC = readFileSync(new URL('./fixtures/photo.heic', import.meta.url));
/** A WebP's chunks, in order. */
function webpChunks(b: Buffer) {
  const out: string[] = [];
  for (let at = 12; at + 8 <= b.length; at += 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) & 1))
    out.push(b.toString('latin1', at, at + 4));
  return out;
}

describe.skipIf(!dbUp)('picture formats', () => {
  let srv: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    srv = await start();
  });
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
  });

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
  }, 60_000); // converts large photos into both versions

  it('downloads: WebP as kept, PNG of a still picture, GIF of an animation; the refusals in clear', async () => {
    const s = await srv.player();
    const still = await send(s, 'chat', await (await photo(3000, 2000)).jpeg().toBuffer());
    const anim = await send(s, 'chat', await animated());
    const long = await send(s, 'chat', await animated(40, 30, LIMITS.gifFrames + 1));
    if (!still.ok || !anim.ok || !long.ok) throw new Error('upload failed');
    // the message says which is animated and its pictures (the viewer offers GIF or PNG, a GIF up to 60 pictures)
    expect((await post(s, still.value.id)).media).toMatchObject({ animated: false, frameCount: 1 });
    expect((await post(s, anim.value.id)).media).toMatchObject({ animated: true, frameCount: 6, full: null });
    expect((await post(s, long.value.id)).media).toMatchObject({ animated: true, frameCount: 61 });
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
    // an animation's WebP: the file kept, byte for byte, every picture (its large version when it has one)
    const big = await send(s, 'chat', await animated(1200, 900));
    if (!big.ok) throw new Error(big.error);
    expect((await post(s, big.value.id)).media).toMatchObject({
      animated: true,
      frameCount: 6,
      full: `${big.value.url}/full`,
    });
    for (const [pic, kept] of [
      [anim, anim.value.url],
      [big, `${big.value.url}/full`],
    ] as const) {
      const file = Buffer.from(await (await get(pic, 'webp')).arrayBuffer());
      expect(file.equals(Buffer.from(await (await load(kept)).arrayBuffer()))).toBe(true);
      expect(webpChunks(file)).toEqual(['VP8X', 'ANIM', ...Array<string>(6).fill('ANMF')]);
      expect(file[20]! & 0x02).toBe(0x02); // VP8X: animated
      expect(await sharp(file, { animated: true }).metadata()).toMatchObject({ pages: 6, delay: Array(6).fill(100) });
    }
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
    expect((await load(`${srv.URL}/media/00000000-0000-0000-0000-000000000000/download?as=webp`)).status).toBe(404);
    // 30 a minute per address (the server converts on the way)
    let last: Response | null = null;
    for (let i = 0; i < 31 && last?.status !== 429; i++) last = await get(still, 'webp');
    expect(last!.status).toBe(429);
    expect(await last!.text()).toBe('Doucement : trop de téléchargements, attends une minute.');
  });

  it('an APNG: animated in the chat, a sticker, an emoji; its default image as a profile photo; a broken one refused', async () => {
    const s = await srv.player();
    // a new file each run (a text chunk after its frames): never a picture stored by an earlier run
    const apng = (tweak: (c: Chunk[]) => void = () => {}) =>
      scene({}, c => {
        tweak(c);
        c.splice(-1, 0, { type: 'tEXt', data: Buffer.concat([Buffer.from('run\0'), randomBytes(8)]) });
      });
    const chat = await send(s, 'chat', apng());
    if (!chat.ok) throw new Error(chat.error);
    expect(chat.value).toMatchObject({ w: 8, h: 6 });
    expect((await post(s, chat.value.id)).media).toMatchObject({ animated: true, frameCount: 4 });
    const elsewhere = { headers: { 'x-forwarded-for': '10.255.0.1' } }; // the downloads' limit spent by another test
    for (const url of [chat.value.url, `${chat.value.url}/download?as=webp`]) {
      const file = Buffer.from(await (await load(url, elsewhere)).arrayBuffer());
      const meta = await sharp(file, { animated: true }).metadata();
      expect(meta).toMatchObject({ format: 'webp', pages: 4, loop: 0, delay: SCENE_DELAYS });
    }
    for (const usage of ['sticker', 'emoji']) {
      const r = await send(s, usage, apng());
      if (!r.ok) throw new Error(r.error);
      const meta = await sharp(Buffer.from(await (await load(r.value.url)).arrayBuffer()), {
        animated: true,
      }).metadata();
      expect(meta, usage).toMatchObject({ pages: 4, delay: SCENE_DELAYS });
    }
    const profile = await send(s, 'photo', apng());
    if (!profile.ok) throw new Error(profile.error);
    const still = Buffer.from(await (await load(profile.value.url)).arrayBuffer());
    expect((await sharp(still, { animated: true }).metadata()).pages ?? 1).toBe(1);
    const [r, g, b] = await sharp(still).raw().toBuffer();
    expect(r! > 200 && g! < 60 && b! < 60).toBe(true); // its first image, red
    const off = apng(c => c.filter(x => x.type === 'fcTL')[2]!.data.writeUInt32BE(7, 12)); // a frame off the canvas
    expect(await send(s, 'chat', off)).toEqual({ ok: false, error: IMAGE_ERRORS.unreadable });
    // 1000 × 1000, 30 frames: 30 megapixels to compose
    const big = writeApng({
      width: 1000,
      height: 1000,
      frames: [plain(1000, 1000, [0, 0, 255, 255]), ...Array.from({ length: 29 }, () => plain(1, 1, [255, 0, 0, 255]))],
    });
    expect(await send(s, 'chat', big)).toEqual({ ok: false, error: APNG_TOO_BIG });
  });

  it('pictures sent all at once are all converted, in turn', async () => {
    const s = await srv.player();
    const all = await Promise.all(
      Array.from({ length: 6 }, async () => send(s, 'chat', await (await photo(900, 700)).jpeg().toBuffer())),
    );
    expect(all.map(r => (r.ok ? 'ok' : r.error))).toEqual(Array(6).fill('ok'));
  });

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
  });
});

describe.skipIf(!dbUp)('HEIC turned off', () => {
  let srv: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    srv = await start({ IMAGES_HEIC: 'false' });
  });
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
