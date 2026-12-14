import { describe, expect, it } from 'vitest';
import { COVER_GEOMETRY, TRIM_MM } from '@slopesque/book/geometry';
import { DEFAULT_PRESET } from '../preset.js';
import { dataUriBlob, ManifestError, readManifest, textureMode } from './manifest.js';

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
    expect(() => readManifest({ ...sample(true), manifestVersion: 2 }, null)).toThrow(ManifestError);
    const broken = { ...sample(true), textures: { pages: [], spine: {}, endpapers: [] } };
    expect(() => readManifest(broken, null)).toThrow(/textures/);
    expect(() => readManifest('<img src=x>', null)).toThrow(ManifestError);
  });

  it('decodes a data URI byte for byte', async () => {
    const b = dataUriBlob('data:application/octet-stream;base64,AAEC/w==');
    expect([...new Uint8Array(await b.arrayBuffer())]).toEqual([0, 1, 2, 255]);
  });
});
