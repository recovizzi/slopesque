// Published books for the tests that run the built server: small books made here (WebP textures, MP3 sounds, the
// manifest of `@slopesque/book/fixtures` around their fingerprints) and their upload as the panel does it — a ticket,
// the manifest, the missing files one per request, the commit.
import { createHash, randomBytes } from 'node:crypto';
import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { fixtureManifest } from '@slopesque/book/fixtures';
import type { BookManifest, TextureRef } from '@slopesque/book';
import type { Ack, BookCommitResult, BookOnline, BookTicket } from '@slopesque/shared';
import { CONFIGURED_STORAGE as storage } from './services.js';
import { load } from './media.js';
import { ask, type Player, type Server } from './server.js';

export const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

let drawn = 0;
/** A WebP of this size, of a colour of its own (each call draws the next, so the fingerprints differ). */
export async function webp(width = 32, height = 32) {
  const n = ++drawn;
  const background = { r: n % 256, g: (n >> 8) % 256, b: (n >> 16) % 256 };
  return sharp({ create: { width, height, channels: 3, background } })
    .webp()
    .toBuffer();
}

/** An MP3 as the server judges one (an ID3v2.3 tag, then `bytes` of its own). */
export const mp3 = (bytes = 200) =>
  Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]), randomBytes(bytes)]);

export interface SmallBook {
  manifest: BookManifest;
  /** Its files by fingerprint. */
  files: Map<string, Buffer>;
}

/** A book of four pages (covers and two interior), its spine (none: `stapled`, a stapled book), and an ambiance on its
 *  first interior page if asked; `turn`: with it, an effect of these bytes the page turn plays. */
export async function smallBook({
  sound = false,
  stapled = false,
  turn,
}: { sound?: boolean; stapled?: boolean; turn?: number } = {}): Promise<SmallBook> {
  const files = new Map<string, Buffer>();
  const add = (b: Buffer) => (files.set(sha256(b), b), sha256(b));
  const texture = async (w: number, h: number): Promise<TextureRef> => ({
    full: add(await webp(w, h)),
    low: add(await webp(Math.ceil(w / 2), Math.ceil(h / 2))),
    w,
    h,
  });
  const pages = [];
  for (let i = 0; i < 4; i++) pages.push(await texture(64, 64));
  const textures = { pages, spine: stapled ? null : await texture(8, 64), endpapers: [] };
  const ambiance = sound || turn !== undefined ? add(mp3()) : null;
  const page = turn === undefined ? null : add(mp3(turn));
  return {
    files,
    manifest: fixtureManifest(
      textures,
      ambiance === null
        ? null
        : {
            sounds: [
              { id: 'forest', src: ambiance, kind: 'ambiance', volume: 0.8 },
              ...(page ? [{ id: 'page', src: page, kind: 'effect' as const, volume: 1 }] : []),
            ],
            cues: [{ pageIndex: 1, ambiance: 'forest', silence: false, effect: null }],
            crossfadeMs: 800,
            duckRatio: 0.5,
            effectQueueMax: 3,
            pageTurnSound: true,
            pageTurnSoundId: page ? 'page' : null,
            defaultVolume: 0.8,
          },
      stapled ? 'stapled' : 'hardcover',
    ),
  };
}

export const weight = (b: SmallBook) => [...b.files.values()].reduce((n, f) => n + f.length, 0);

/** The publication's steps against a server. */
export function publishing(srv: () => Server) {
  const ticket = (p: Player, name: string, b: SmallBook, bookId: string | null = null) =>
    ask<BookTicket>(p.s, 'book:get-ticket', { bookId, name, bytes: weight(b) + 4096, fileCount: b.files.size });

  async function http<T>(url: string, t: string, method: 'PUT' | 'POST', body?: Buffer | string, type?: string) {
    const r = await load(url, {
      method,
      headers: { 'x-ticket': t, ...(type ? { 'content-type': type } : {}) },
      body,
    });
    return { status: r.status, answer: (await r.json()) as Ack<T>, headers: r.headers };
  }
  const sendManifest = (url: string, t: string, m: BookManifest | string) =>
    http<{ missing: string[] }>(
      `${url}/manifest`,
      t,
      'PUT',
      typeof m === 'string' ? m : JSON.stringify(m),
      'application/json',
    );
  const sendFile = (url: string, t: string, sha: string, body: Buffer) =>
    http<null>(`${url}/files/${sha}`, t, 'PUT', body, 'application/octet-stream');
  const commit = (url: string, t: string) =>
    http<Exclude<BookCommitResult, { ok: false }>['value']>(`${url}/commit`, t, 'POST');

  /** The whole publication: the book online (a refusal throws). */
  async function publish(p: Player, name: string, b: SmallBook, bookId: string | null = null): Promise<BookOnline> {
    const t = await ticket(p, name, b, bookId);
    if (!t.ok) throw new Error(`book:get-ticket refused: ${t.error}`);
    if (!t.value.ok) throw new Error(`name refused: ${t.value.reason}`);
    const { url, ticket: tk } = t.value;
    const m = await sendManifest(url, tk, b.manifest);
    if (!m.answer.ok) throw new Error(`manifest refused: ${m.answer.error}`);
    for (const sha of m.answer.value.missing) {
      const f = await sendFile(url, tk, sha, b.files.get(sha)!);
      if (!f.answer.ok) throw new Error(`file refused: ${f.answer.error}`);
    }
    const c = await commit(url, tk);
    if (!c.answer.ok) throw new Error(`commit refused: ${c.answer.error}`);
    if ('reason' in c.answer.value) throw new Error(`commit: ${c.answer.value.reason}`);
    return c.answer.value;
  }

  /** A member of a room (the right to publish), named. */
  async function author(name = 'Léa') {
    return srv().player({ name, join: await srv().room() });
  }

  return { ticket, sendManifest, sendFile, commit, publish, author };
}

/** The keys of the books' bucket under `prefix` (the configuration the tests' servers have). */
export async function bucketKeys(prefix: string): Promise<string[]> {
  const s3 = new S3Client({
    endpoint: storage.endpoint ?? '',
    region: storage.region,
    forcePathStyle: true,
    credentials: { accessKeyId: storage.accessKey ?? '', secretAccessKey: storage.secretKey ?? '' }, // gitleaks:allow (read from the environment)
  });
  const r = await s3.send(new ListObjectsV2Command({ Bucket: storage.booksBucket, Prefix: prefix }));
  s3.destroy();
  return (r.Contents ?? []).map(o => o.Key!).sort();
}
