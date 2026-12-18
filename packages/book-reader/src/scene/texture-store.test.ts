// The texture store when a page changes at its source (spec F-102): the old picture stays on the GPU until the new one
// replaces it (no blank page), and a picture decoded for an older content is never kept; when the plan wants a picture
// smaller, the same; the book's dressing kept for its life (never sent again). Node: decoding and the GPU are
// stand-ins (`createImageBitmap` gives a sized object, the renderer does nothing).
import type { WebGLRenderer } from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BookSource, Picture } from '../book/source.js';
import { dims } from '../test-support.js';
import { gpuBytes, keptDressing, lodPlan, seenAt } from '../textures/lod.js';
import type { Level, TextureKey } from '../textures/keys.js';
import { TextureStore } from './texture-store.js';

interface Fake {
  width: number;
  height: number;
  content: string;
  close(): void;
}

beforeAll(() => {
  vi.stubGlobal('createImageBitmap', async (p: Blob) => {
    const { content, w } = JSON.parse(await p.text()) as { content: string; w: number };
    return { width: w, height: w, content, close() {} };
  });
});
afterAll(() => void vi.unstubAllGlobals());

const renderer: Pick<WebGLRenderer, 'initTexture'> = { initTexture() {} };
const tick = () => new Promise(r => setTimeout(r, 5));

/** A source whose pictures say which content they are (`content` changes as the page is edited). */
function source(delay: () => Promise<void> = () => Promise.resolve()) {
  const s = { content: 'v1' };
  const book: BookSource = {
    size: (_k: TextureKey, l: Level) => (l === 'full' ? { w: 2048, h: 2048 } : { w: 512, h: 512 }),
    load: async (_k: TextureKey, l: Level) => {
      const content = s.content;
      await delay();
      const picture: Picture = new Blob([JSON.stringify({ content, w: l === 'full' ? 2048 : 512 })]);
      return picture;
    },
  };
  return { s, book };
}

const shown = (store: TextureStore, key: TextureKey) => (store.get(key)?.image as Fake | undefined)?.content ?? null;

describe('a texture changed at its source', () => {
  it('keeps the old picture on the GPU until the new one is decoded and sent', async () => {
    const { s, book } = source();
    const store = new TextureStore(
      book,
      () => 4,
      () => {},
    );
    store.setPlan(new Map([['p1', 'full']]));
    await tick();
    while (store.upload(renderer));
    expect(shown(store, 'p1')).toBe('v1');
    expect(store.levels()).toEqual({ p1: 'full' });

    s.content = 'v2';
    store.invalidate('p1');
    expect(shown(store, 'p1')).toBe('v1'); // still drawn: no placeholder
    expect(store.pending()).toBe(true);
    await tick();
    while (store.upload(renderer));
    expect(shown(store, 'p1')).toBe('v2');
    expect(store.levels()).toEqual({ p1: 'full' });
    expect(store.pending()).toBe(false);
  });

  it('a picture decoded for the older content is dropped and loaded again', async () => {
    let release: () => void = () => {};
    const { s, book } = source(() => new Promise<void>(r => (release = r)));
    const store = new TextureStore(
      book,
      () => 4,
      () => {},
    );
    store.setPlan(new Map([['p2', 'low']]));
    s.content = 'v2';
    store.invalidate('p2'); // while v1 is being decoded
    release();
    await tick();
    await tick();
    release();
    await tick();
    await tick();
    while (store.upload(renderer));
    expect(shown(store, 'p2')).toBe('v2');
  });
});

describe('the plan moving with the reading', () => {
  it('a full picture wanted small stays drawn until the small one replaces it: never a placeholder', async () => {
    const { book } = source();
    const store = new TextureStore(
      book,
      () => 4,
      () => {},
    );
    store.setPlan(new Map([['p0', 'full']]));
    await tick();
    while (store.upload(renderer));
    const full = store.get('p0');
    store.setPlan(new Map([['p0', 'low']]));
    expect(store.get('p0')).toBe(full);
    await tick();
    while (store.upload(renderer));
    expect(store.levels()).toEqual({ p0: 'low' });
    expect(store.get('p0')).not.toBe(full);
  });

  it('read to the end and back: the covers, the spine and the endpapers are never sent again', async () => {
    const d = dims(12);
    const { book } = source();
    const store = new TextureStore(
      book,
      () => 4,
      () => {},
    );
    const bytes = (k: TextureKey, l: Level) => {
      const s = book.size(k, l);
      return s ? gpuBytes(s.w, s.h) : 0;
    };
    const kept = keptDressing(d, 256 * 1024 * 1024, bytes);
    expect(kept).toEqual(['p0', `p${2 * 12 + 1}`, 'spine', 'endpaper-front', 'endpaper-back']);
    const read = async (p: number) => {
      store.setPlan(lodPlan(d, p, 256 * 1024 * 1024, bytes, kept));
      await tick();
      while (store.upload(renderer));
    };
    await read(0);
    const first = store.ids();
    const positions = [...Array(d.leaves + 1).keys()];
    for (const p of [...positions, ...positions.reverse()]) {
      await read(p);
      for (const k of kept) expect(store.ids()[k], `${k} at ${p}`).toBe(first[k]);
    }
  });

  it('the spread just left, coming back: drawn from the same textures all the way (never loading again)', async () => {
    const d = dims(12);
    const { book } = source();
    const store = new TextureStore(
      book,
      () => 4,
      () => {},
    );
    const bytes = (k: TextureKey, l: Level) => {
      const s = book.size(k, l);
      return s ? gpuBytes(s.w, s.h) : 0;
    };
    // a budget too small to keep the dressing for the book's life: only what one turn can show
    const budget = 200 * 1024 * 1024;
    const read = async (p: number) => {
      store.setPlan(lodPlan(d, p, budget, bytes));
      await tick();
      while (store.upload(renderer));
    };
    for (const p of [0, 1, 2, 3]) {
      await read(p);
      const ids = store.ids();
      await read(p + 1);
      await read(p);
      for (const k of seenAt(d, p)) expect(store.ids()[k], `${k} back at ${p}`).toBe(ids[k]);
    }
  });
});

describe('the full pictures scaled to the budget', () => {
  it('decoded at the size asked, the small ones at their own', async () => {
    const asked: (ImageBitmapOptions | undefined)[] = [];
    vi.stubGlobal('createImageBitmap', async (_p: Blob, o?: ImageBitmapOptions) => {
      asked.push(o);
      return { width: o?.resizeWidth ?? 512, height: o?.resizeHeight ?? 512, close() {} };
    });
    const { book } = source();
    const store = new TextureStore(
      book,
      () => 4,
      () => {},
      (_k, l) => (l === 'full' ? { w: 1500, h: 1400 } : null),
    );
    store.setPlan(new Map([['p1', 'full']]));
    await tick();
    while (store.upload(renderer));
    expect(asked.map(o => o?.resizeWidth ?? null).sort()).toEqual([1500, null]);
    expect(asked.find(o => o?.resizeWidth)?.resizeHeight).toBe(1400);
    expect(store.bytes()).toBe(gpuBytes(1500, 1400));
    vi.unstubAllGlobals();
  });
});
