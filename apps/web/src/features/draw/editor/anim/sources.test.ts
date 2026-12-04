// The animation's memory (add-draw-app 4.6): the frames' source pictures decoded once, only those the cells show, at
// the layer's size, every bitmap closed with the project; a browser that can't decode keeps the first picture; the
// LRU of composed cells keeps its size and lets the oldest go.
import { describe, expect, test, vi } from 'vitest';
import { animatedDoc } from '../test/anim';
import { fakeBitmap, fakeDecoder } from '../test/anim';
import { Lru } from './lru';
import { FrameSources, sourceIndices } from './sources';

const INFO = { w: 8, h: 6, count: 5, delays: [100, 100, 100, 100, 100] };
const blob = new Blob(['gif']);

describe('the frames source cache', () => {
  test('decodes the pictures asked for once, at the size asked, and closes them all with the project', async () => {
    const { decoder, asked, made } = fakeDecoder(INFO);
    const sources = new FrameSources(decoder);
    expect(sources.get('a', 4, 3, 0)).toBeUndefined();
    await sources.load('a', blob, 'image/gif', 4, 3, [0, 2, 4]);
    await sources.load('a', blob, 'image/gif', 4, 3, [0, 2]); // already there: no decoding
    expect(asked).toEqual([{ indices: [0, 2, 4], size: { w: 4, h: 3 } }]);
    expect(sources.get('a', 4, 3, 2)).toBe(made[1]);
    expect(sources.has('a', 4, 3, [0, 2, 4])).toBe(true);
    await sources.load('a', blob, 'image/gif', 4, 3, [1, 2]); // only the missing one
    expect(asked[1]!.indices).toEqual([1]);
    expect(sources.size).toBe(4);
    sources.close();
    expect(made.every(b => b.closed)).toBe(true);
    expect(sources.size).toBe(0);
    expect(sources.get('a', 4, 3, 0)).toBeUndefined();
  });

  test('a decoding that ends after the close gives back nothing (its bitmaps closed); one after it, none', async () => {
    const { decoder, made } = fakeDecoder(INFO);
    const sources = new FrameSources(decoder);
    const loading = sources.load('a', blob, 'image/gif', 4, 3, [0, 1]);
    await Promise.resolve(); // the decoding under way
    await Promise.resolve();
    sources.close();
    await loading;
    expect(made).toHaveLength(2);
    expect(made.every(b => b.closed)).toBe(true);
    expect(sources.size).toBe(0);
    await sources.load('a', blob, 'image/gif', 4, 3, [0]); // a remount (StrictMode) decodes again
    expect(sources.size).toBe(1);
  });

  test('a browser without ImageDecoder: the first picture stands for every frame', async () => {
    const { DecodeError } = await import('./decode');
    const first = fakeBitmap(0);
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() => Promise.resolve(first)),
    );
    const sources = new FrameSources({
      probe: () => Promise.reject(new DecodeError('unsupported')),
      frames: () => Promise.reject(new DecodeError('unsupported')),
    });
    await sources.load('a', blob, 'image/gif', 4, 3, [0, 3]);
    expect(sources.get('a', 4, 3, 3)).toBe(first);
    vi.unstubAllGlobals();
  });

  test('the pictures a layer shows: its cells from the file, each once', () => {
    const cells = {
      f1: { base: { from: 'source' as const, index: 3 }, stamps: [] },
      f2: { base: { from: 'source' as const, index: 1 }, stamps: [] },
      f3: { base: { from: 'source' as const, index: 3 }, stamps: [] },
      f4: { base: { from: 'blank' as const }, stamps: [] },
    };
    const layer = animatedDoc(1).layers.find(l => l.kind === 'frames');
    if (layer?.kind !== 'frames') throw new Error('no frames layer');
    expect(sourceIndices({ ...layer, cells })).toEqual([1, 3]);
  });
});

describe('the LRU', () => {
  test('keeps `size` entries, the least recently read leaving first, each one handed back', () => {
    const gone: string[] = [];
    const lru = new Lru<string, number>(2, (_v, k) => gone.push(k));
    lru.set('a', 1);
    lru.set('b', 2);
    expect(lru.get('a')).toBe(1); // a is now the newest
    lru.set('c', 3);
    expect(gone).toEqual(['b']);
    expect(lru.has('b')).toBe(false);
    lru.set('a', 4); // replaced: the old value let go
    expect(gone).toEqual(['b', 'a']);
    lru.clear();
    expect(gone).toEqual(['b', 'a', 'c', 'a']);
    expect(lru.length).toBe(0);
  });
});
