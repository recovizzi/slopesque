// The texture store when a page changes at its source (spec F-102): the old picture stays on the GPU until the new one
// replaces it (no blank page), and a picture decoded for an older content is never kept. Node: decoding and the GPU
// are stand-ins (`createImageBitmap` gives a sized object, the renderer does nothing).
import type { WebGLRenderer } from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BookSource, Picture } from '../book/source.js';
import type { Level, TextureKey } from '../textures/lod.js';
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
