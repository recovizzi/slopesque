// Test helpers (excluded from the build).
import { addLayer, FULL_PROFILE, makeImage } from '@slopesque/draw';
import { newUlid, type Ulid } from './ids.js';
import { squareBook } from './fixtures.js';
import type { Book } from './schema/book.js';
import type { BookManifest } from './schema/manifest.js';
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

export const PRESET: RenderPreset = {
  presetVersion: 1,
  camera: {
    fovDeg: 28,
    tiltLandscapeDeg: 14,
    tiltPortraitDeg: 8,
    fill: 0.86,
    zoomMax: 3,
    zoomMs: 120,
    reframeMs: 300,
    portraitPanMs: 600,
    portraitPullback: 0.92,
  },
  book: {
    overhangCm: 0.35,
    boardThicknessCm: 0.3,
    boardRadiusCm: 0.25,
    sheetThicknessCm: 0.012,
    minBlockCm: 0.25,
    hingeCm: 0.4,
    spineGapCm: 0.1,
    blockSettleMs: 150,
  },
  materials: {
    cover: { roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.12, grain: 0.25 },
    paper: { roughness: 0.92, backDarken: 0.03 },
    edges: { roughness: 0.85 },
    gutterShadow: 0.18,
    turnShadow: 0.35,
    curlShadow: 0.22,
  },
  curl: {
    radiusRatio: 0.12,
    liftRatio: 0.18,
    segments: [48, 12],
    autoFlipMs: 900,
    spring: { stiffness: 170, damping: 26 },
    completeThreshold: 0.5,
    flickVelocity: 0.6,
    hoverPeelRatio: 0.06,
    maxConcurrent: 3,
    autoGrab: 'edge',
    hoverZone: 0.12,
    hoverMs: 200,
    landing: 0.1,
  },
  lights: { envIntensity: 0.9, key: { intensity: 1.6, azimuthDeg: -35, elevationDeg: 55 }, rim: 0.35 },
  post: {
    bloom: { intensity: 0.35, threshold: 0.85, radius: 0.6 },
    vignette: 0.25,
    grain: 0.03,
    toneMapping: 'AgX',
    exposure: 1,
    ao: false,
  },
  intro: {
    durationMs: 3000,
    turns: 1,
    tiltStartDeg: 35,
    landingBounce: 0.04,
    startOffsetScreens: 1.6,
    skipMs: 300,
    fadeMs: 400,
  },
  rotation: { maxTiltDeg: 25, inertiaHalfLifeMs: 250, faceSnapDeg: 30 },
  backgrounds: { halos: 3, haloStrength: 0.08, stars: [150, 300], flakes: [120, 250], idleFps: 30 },
  quality: { default: 'high', mobileDefault: 'medium', panelDefault: 'medium', frameBudgetMs: 20 },
};

export const manifest = (): BookManifest => ({
  manifestVersion: 1,
  title: 'Pipo le petit nuage',
  author: 'Rémi Covizzi',
  lang: 'fr',
  format: book().format,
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
