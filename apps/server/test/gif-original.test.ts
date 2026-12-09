// A provider's GIF and its standard GIF (openspec add-image-viewer, decision 11: « pas de GIF » on a provider's GIF):
// answers shaped like KLIPY's and GIPHY's real ones (every rendition, extra fields, a query on GIPHY's links) through
// the GIF service give `original`, the GIF the viewer downloads; the message that carries it keeps it; a GIF kept
// before the field (a message, a favourite, a page in cache: original null) gets GIPHY's deduced.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GifPage } from '@slopesque/shared';
import type { CacheService } from '../src/cache/cache.service.js';
import { messageView } from '../src/messages/message-views.js';

/** A view sent to everyone, no kind's own view. */
const EVERYONE = { me: null, kinds: new Map() };
import type { Env } from '../src/config/config.module.js';
import { GifService } from '../src/external/gif.service.js';

const rendition = (url: string, width = 498, height = 280) => ({ url, width, height, size: 1916035 });
const KLIPY_ANSWER = {
  result: true,
  data: {
    data: [
      {
        id: 8812345,
        slug: 'cat-dance-8812345',
        title: 'Cat Dance',
        type: 'gif',
        blur_preview: 'data:image/jpeg;base64,AAAA',
        tags: ['cat'],
        file: {
          hd: {
            gif: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/xoJHxP6l.gif'),
            webp: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/xoJHxP6l.webp'),
            mp4: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/xoJHxP6l.mp4'),
          },
          md: { gif: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/IPLr6ZIk.gif') },
          sm: {
            gif: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/aB3k.gif', 220, 124),
            webp: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/aB3k.webp', 220, 124),
          },
          xs: { webp: rendition('https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/z.webp', 90, 50) },
        },
      },
    ],
    current_page: 1,
    per_page: 24,
    has_next: false,
  },
};
const G = 'https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExcWZ4/3o7aCSPqXE5C6T8tBC';
const q = (r: string) => `?cid=790b7611qfx&ep=v1_gifs_search&rid=${r}&ct=g`;
const GIPHY_ANSWER = {
  data: [
    {
      type: 'gif',
      id: '3o7aCSPqXE5C6T8tBC',
      url: 'https://giphy.com/gifs/cat-3o7aCSPqXE5C6T8tBC',
      title: 'Cat GIF',
      rating: 'g',
      images: {
        original: {
          height: '270',
          width: '480',
          size: '1520384',
          frames: '36',
          url: `${G}/giphy.gif${q('giphy.gif')}`,
          mp4: `${G}/giphy.mp4${q('giphy.mp4')}`,
          webp: `${G}/giphy.webp${q('giphy.webp')}`,
        },
        fixed_width: {
          height: '113',
          width: '200',
          size: '310295',
          url: `${G}/200w.gif${q('200w.gif')}`,
          webp: `${G}/200w.webp${q('200w.webp')}`,
          mp4: `${G}/200w.mp4${q('200w.mp4')}`,
        },
      },
    },
  ],
  pagination: { total_count: 1, count: 1, offset: 0 },
  meta: { status: 200, msg: 'OK', response_id: 'x' },
};

const memory = () => {
  const kept = new Map<string, unknown>();
  const cache: Pick<CacheService, 'get' | 'set'> = {
    get: async <T>(k: string) => (kept.get(k) as T | undefined) ?? null,
    set: async (k: string, v: unknown) => void kept.set(k, v),
  };
  return { kept, cache };
};
const service = (env: Partial<Env>, m = memory()) => new GifService(env as Env, m.cache as CacheService);
const answering = (body: unknown) =>
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status: 200 }));
afterEach(() => vi.unstubAllGlobals());

describe("a provider's GIF and its standard GIF", () => {
  it('KLIPY: shown in its small WebP, its standard GIF the HD one', async () => {
    answering(KLIPY_ANSWER);
    const page = await service({ KLIPY_API_KEY: 'k' }).page('chat', 0);
    expect(page.items[0]).toMatchObject({
      provider: 'KLIPY',
      url: 'https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/aB3k.webp',
      original: 'https://static.klipy.com/ii/d7aec6f6f171607374b2065c836f92f4/9c/a4/xoJHxP6l.gif',
    });
  });
  it('GIPHY: shown in its fixed width WebP, its standard GIF the original one', async () => {
    answering(GIPHY_ANSWER);
    const page = await service({ GIPHY_API_KEY: 'k' }).page('chat', 0);
    expect(page.items[0]).toMatchObject({
      provider: 'GIPHY',
      url: `${G}/200w.webp${q('200w.webp')}`,
      original: `${G}/giphy.gif${q('giphy.gif')}`,
    });
  });
  it('the message that carries it keeps it; one kept before the field gets GIPHY’s deduced', async () => {
    answering(GIPHY_ANSWER);
    const gif = (await service({ GIPHY_API_KEY: 'k' }).page('chat', 0)).items[0]!;
    const row = (g: object) =>
      ({ id: 1, authorId: 'lea', kind: 'media', text: '', createdAt: new Date(), mediaKind: 'gif', gif: g }) as never;
    expect(messageView(row(gif), {}, null, undefined, EVERYONE).media).toMatchObject({ kind: 'gif', frameCount: 0 });
    expect(messageView(row(gif), {}, null, undefined, EVERYONE).media?.gif?.original).toBe(gif.original);
    const { original: _, ...before } = gif;
    expect(messageView(row(before), {}, null, undefined, EVERYONE).media?.gif?.original).toBe(`${G}/giphy.gif`);
  });
  it('a page cached before the field: GIPHY’s deduced', async () => {
    const m = memory();
    m.kept.set('gif:GIPHY:chat:0', {
      items: [{ id: 'x', provider: 'GIPHY', url: `${G}/200w.webp${q('200w.webp')}`, w: 200, h: 113, title: 't' }],
      next: null,
      provider: 'GIPHY',
      error: null,
    } satisfies Omit<GifPage, 'items'> & { items: object[] });
    const page = await service({ GIPHY_API_KEY: 'k' }, m).page('chat', 0);
    expect(page.items[0]?.original).toBe(`${G}/giphy.gif`);
  });
});
