// Test helpers (excluded from the build).
import { addLayer, FULL_PROFILE, makeImage } from '@slopesque/draw';
import { newUlid, type Ulid } from './ids.js';
import { FIXTURE_PRESET, squareBook } from './fixtures.js';
import type { Book } from './schema/book.js';
import { MANIFEST_VERSION, type BookManifest } from './schema/manifest.js';
import type { Page } from './schema/page.js';
import type { RenderPreset } from './schema/preset.js';
import type { Sound } from './schema/sound.js';

/** A deep copy that is plain JSON, as a stored file is. */
export const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export const book = (): Book => json(squareBook().book);
export const pages = (): Page[] => json(squareBook().pages);
export const ulid = (n: number): Ulid =>
  newUlid(1_800_000_000_000, () => Uint8Array.from({ length: 16 }, () => n % 32));

export const sound = (kind: Sound['kind'], id: Ulid = newUlid()): Sound => ({
  id,
  name: kind === 'ambiance' ? 'Forêt' : 'Mouette',
  assetId: 'a'.repeat(64),
  kind,
  durationS: 12.5,
  bytes: 120_000,
  quality: 'normal',
  volume: 0.8,
});

export const PRESET: RenderPreset = FIXTURE_PRESET;

export const manifest = (): BookManifest => ({
  manifestVersion: MANIFEST_VERSION,
  title: 'Pipo le petit nuage',
  author: 'Rémi Covizzi',
  lang: 'fr',
  format: book().format,
  binding: book().binding,
  cover: book().cover,
  sheets: 6,
  textures: {
    pages: [{ full: 'textures/p00-9f3c.webp', low: 'textures/p00-9f3c-lo.webp', w: 2048, h: 2048 }],
    spine: { full: 'textures/spine-1a2b.webp', low: 'textures/spine-1a2b-lo.webp', w: 256, h: 2048 },
    endpapers: [],
  },
  sound: null,
  text: [{ pageIndex: 2, plain: 'Tout là-haut, au-dessus des toits…' }],
  presentation: book().presentation,
  preset: PRESET,
  build: { hash: '9f3c', extensionVersion: '0.3.0', date: '2026-12-13T10:00:00Z' },
});

/** The page with an image (a 10 px square) of the asset `assetId`. */
export function withPicture(page: Page, assetId: string): Page {
  const doc = page.draw;
  const d = { ...doc, assets: { ...doc.assets, [assetId]: { mime: 'image/webp', w: 10, h: 10, bytes: 100 } } };
  const r = addLayer(d, makeImage(d, { asset: assetId, w: 10, h: 10 }, { x: 5, y: 5 }), FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return { ...page, draw: r.doc };
}
