import { describe, expect, it, vi } from 'vitest';
import { COVER_GEOMETRY, TRIM_MM } from '@slopesque/book/geometry';
import { DEFAULT_PRESET } from '../preset.js';
import { dataUriBlob, ManifestError, readManifest, soundBytes, textureMode } from './manifest.js';

/** A manifest of 2 sheets whose textures are `data:` URIs, or paths. */
function sample(inline: boolean) {
  const ref = (name: string) => {
    const src = inline ? `data:image/webp;base64,${btoa(name)}` : `textures/${name}.webp`;
    return { full: src, low: src, w: 2048, h: 1024 };
  };
  return {
    manifestVersion: 1,
    title: '<img src=x onerror=alert(1)>',
    author: 'Léa',
    lang: 'fr',
    format: {
      shape: 'square',
      trimMm: TRIM_MM.square,
      bleedMm: 3,
      marginProfile: 'screen',
      safeMm: { outer: 5, inner: 8 },
    },
    cover: COVER_GEOMETRY,
    sheets: 2,
    textures: { pages: Array.from({ length: 6 }, (_, i) => ref(`p${i}`)), spine: ref('spine'), endpapers: [ref('e')] },
    sound: null,
    text: [{ pageIndex: 1, plain: 'Il était une fois' }],
    presentation: {
      background: { kind: 'snow', density: 0.5, intensity: 'normal' },
      startClosed: true,
      showNavButtons: true,
      showPageIndicator: true,
      textureQuality: 'standard',
      description: '',
    },
    preset: DEFAULT_PRESET,
    build: { hash: 'x', extensionVersion: '0.2.0', date: '2026-12-14T00:00:00.000Z' },
  };
}

describe('the manifest read by the reader', () => {
  it('reads its book: title as text, language, pages, the small textures’ size', () => {
    const b = readManifest(sample(true), null);
    expect(b.sheets).toBe(2);
    expect(b.title).toBe('<img src=x onerror=alert(1)>');
    expect(b.source.size('p1', 'full')).toEqual({ w: 2048, h: 1024 });
    expect(b.source.size('p1', 'low')).toEqual({ w: 512, h: 256 });
    expect(b.source.size('endpaper-back', 'full')).toEqual({ w: 2048, h: 1024 });
  });

  it('recognises its mode: `data:` decoded to a Blob without fetch, paths loaded beside the page', async () => {
    expect(textureMode('data:image/webp;base64,AA==')).toBe('inline');
    expect(textureMode('textures/p1.webp')).toBe('path');
    const blob = await readManifest(sample(true), null).source.load('p2', 'full');
    expect(blob instanceof Blob && (await blob.text())).toBe('p2');
    const asked: string[] = [];
    const book = readManifest(sample(false), 'https://livres.example/pipo/', async url => {
      asked.push(url);
      return new Blob(['x']);
    });
    await book.source.load('spine', 'low');
    expect(asked).toEqual(['https://livres.example/pipo/textures/spine.webp']);
  });

  it('refuses a version out of its range and a manifest without what it needs', () => {
    expect(() => readManifest({ ...sample(true), manifestVersion: 3 }, null)).toThrow(ManifestError);
    const broken = { ...sample(true), textures: { pages: [], spine: {}, endpapers: [] } };
    expect(() => readManifest(broken, null)).toThrow(/textures/);
    expect(() => readManifest('<img src=x>', null)).toThrow(ManifestError);
  });

  it('reads the binding: a version 1 (an older book) a hard cover; a soft cover, its finish, no board nor spine', async () => {
    expect(readManifest(sample(true), null).binding).toEqual({ kind: 'hardcover' });
    const hard = { ...sample(true), manifestVersion: 2, binding: { kind: 'hardcover' } };
    expect(readManifest(hard, null).binding).toEqual({ kind: 'hardcover' });
    const m = { ...sample(true), manifestVersion: 2 };
    const textures = { ...m.textures, spine: null };
    const b = readManifest({ ...m, binding: { kind: 'softcover', finish: 'paper' }, cover: null, textures }, null);
    expect(b.binding).toEqual({ kind: 'softcover', finish: 'paper' });
    expect(b.source.size('spine', 'full')).toBeNull();
    expect(await b.source.load('spine', 'full')).toBeNull();
    for (const binding of [{ kind: 'softcover', finish: 'gloss' }, { kind: 'softcover' }, 'soft', null, undefined])
      expect(() => readManifest({ ...m, binding }, null)).toThrow(/binding/);
  });

  it('reads a perfect bound book: its finish, no board, its spine’s texture', async () => {
    const m = { ...sample(true), manifestVersion: 2, binding: { kind: 'perfectbound', finish: 'print' }, cover: null };
    const b = readManifest(m, null);
    expect(b.binding).toEqual({ kind: 'perfectbound', finish: 'print' });
    expect(b.source.size('spine', 'full')).toEqual({ w: 2048, h: 1024 });
    expect(await b.source.load('spine', 'full')).toBeInstanceOf(Blob);
    expect(() => readManifest({ ...m, binding: { kind: 'perfectbound' } }, null)).toThrow(/binding/);
  });

  it('gives a preset saved before the soft cover and the staples their groups’ defaults', () => {
    const { softCover: _c, staples: _s, perfectBound: _p, ...older } = DEFAULT_PRESET;
    const b = readManifest({ ...sample(true), preset: older }, null);
    expect(b.preset.softCover).toEqual(DEFAULT_PRESET.softCover);
    expect(b.preset.perfectBound).toEqual(DEFAULT_PRESET.perfectBound);
    expect(b.preset.staples).toEqual(DEFAULT_PRESET.staples);
    const own = { ...DEFAULT_PRESET.staples, count: 3 };
    expect(readManifest({ ...sample(true), preset: { ...DEFAULT_PRESET, staples: own } }, null).preset.staples).toEqual(
      own,
    );
  });

  it('gives a preset saved before the gutter’s reach its default, an own one kept', () => {
    const { gutterCm: _g, ...book } = DEFAULT_PRESET.book;
    const b = readManifest({ ...sample(true), preset: { ...DEFAULT_PRESET, book } }, null);
    expect(b.preset.book.gutterCm).toBe(DEFAULT_PRESET.book.gutterCm);
    const own = { ...DEFAULT_PRESET.book, gutterCm: 2.5 };
    expect(readManifest({ ...sample(true), preset: { ...DEFAULT_PRESET, book: own } }, null).preset.book).toEqual(own);
  });

  it('decodes a data URI byte for byte', async () => {
    const b = dataUriBlob('data:application/octet-stream;base64,AAEC/w==');
    expect([...new Uint8Array(await b.arrayBuffer())]).toEqual([0, 1, 2, 255]);
  });
});

describe('the sounds of the manifest', () => {
  const sound = {
    sounds: [{ id: 'forest', src: 'data:audio/mpeg;base64,SUQz', kind: 'ambiance', volume: 0.8 }],
    cues: [{ pageIndex: 1, ambiance: 'forest', silence: false, effect: null }],
    crossfadeMs: 2000,
    duckRatio: 0.6,
    effectQueueMax: 3,
    pageTurnSound: true,
    pageTurnSoundId: null,
    defaultVolume: 0.6,
  };
  it('a silent book has none; a book’s sounds are read as they are', () => {
    expect(readManifest(sample(true), null).sound).toBeNull();
    expect(readManifest({ ...sample(true), sound }, null).sound).toEqual(sound);
    const turn = { ...sound, pageTurnSoundId: 'forest' };
    expect(readManifest({ ...sample(true), sound: turn }, null).sound).toEqual(turn);
  });
  it('a manifest written before the page turn could play a book’s sound: the reader’s own rustle', () => {
    const { pageTurnSoundId: _, ...older } = sound;
    expect(readManifest({ ...sample(true), sound: older }, null).sound).toEqual(sound);
  });
  it('sounds it can’t read leave the book silent, not broken', () => {
    const broken = { ...sound, crossfadeMs: '2s' };
    expect(readManifest({ ...sample(true), sound: broken }, null).sound).toBeNull();
    expect(readManifest({ ...sample(true), sound: { ...sound, cues: [{}] } }, null).sound).toBeNull();
  });
  it('a sound’s bytes: from the file itself, or beside the page', async () => {
    expect(new Uint8Array(await soundBytes('data:audio/mpeg;base64,SUQz', null))).toEqual(Uint8Array.of(73, 68, 51));
    const fetched: string[] = [];
    const fetchStub = (url: string) => {
      fetched.push(url);
      return Promise.resolve(
        new Response(url.endsWith('gone.mp3') ? null : 'mp3', { status: url.endsWith('gone.mp3') ? 404 : 200 }),
      );
    };
    vi.stubGlobal('fetch', fetchStub);
    try {
      expect(new TextDecoder().decode(await soundBytes('sounds/a.mp3', 'https://livres.example/pipo/'))).toBe('mp3');
      await expect(soundBytes('gone.mp3', null)).rejects.toThrow(ManifestError);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(fetched).toEqual(['https://livres.example/pipo/sounds/a.mp3', 'gone.mp3']);
  });
});
