// Small valid books for the tests of every layer (and the end-to-end tests): one per shape, four interior pages, a
// stapled one and a perfect bound one; ids and dates fixed so that two runs give the same books; a render preset, and
// a manifest around given textures (the server's publication tests). `@slopesque/book/fixtures`.
import { createBook, type BookWithPages } from './create.js';
import { SHAPES, type BindingKind, type BookShape } from './schema/format.js';
import { hasSpine, isSoft } from './geometry.js';
import { newUlid, type Ulid } from './ids.js';
import { MANIFEST_VERSION, type BookManifest } from './schema/manifest.js';
import type { RenderPreset } from './schema/preset.js';

export { drawnBook } from './fixtures-drawn.js';

const NOW = new Date('2026-12-14T10:00:00.000Z');

/** Ids that never repeat across the fixtures: the book's rank, then a counter, in the random part. */
function counter(book: number): () => Ulid {
  let n = 0;
  return () => {
    n += 1;
    // five bits a character: the book on the one before last, the counter on the last and, past 31, the third last
    return newUlid(NOW.getTime(), () =>
      Uint8Array.from({ length: 16 }, (_, i) => (i === 14 ? book : i === 15 ? n % 32 : i === 13 ? (n >> 5) % 32 : 0)),
    );
  };
}

const TITLES: Readonly<Record<BookShape, string>> = {
  square: 'Pipo le petit nuage',
  portrait: 'La forêt qui chante',
  landscape: 'Le grand voyage',
};

/** A book of this shape. */
export const fixtureBook = (shape: BookShape): BookWithPages =>
  createBook({
    title: TITLES[shape],
    author: 'gente personne',
    shape,
    interiorPages: 4,
    now: NOW,
    newId: counter(SHAPES.indexOf(shape) + 1),
  });

export const squareBook = (): BookWithPages => fixtureBook('square');
export const portraitBook = (): BookWithPages => fixtureBook('portrait');
export const landscapeBook = (): BookWithPages => fixtureBook('landscape');

/** The square book, not bound: a soft cover (printed finish), its covers pages like the others. */
export const stapledBook = (): BookWithPages =>
  createBook({
    title: 'Le petit journal',
    author: 'gente personne',
    shape: 'square',
    binding: { kind: 'stapled', finish: 'print' },
    interiorPages: 4,
    now: NOW,
    newId: counter(SHAPES.length + 2),
  });

/** The square book bound « Dos carré collé » (paper finish): its spine from its pages — 80 interior pages by
 *  default, a spine wide enough for its title. */
export const perfectBook = (interiorPages = 80): BookWithPages =>
  createBook({
    title: 'Le grand recueil',
    author: 'gente personne',
    shape: 'square',
    binding: { kind: 'perfectBound', finish: 'paper' },
    interiorPages,
    now: NOW,
    newId: counter(SHAPES.length + 3),
  });

/** The colours of the big book's pages, in turn. */
const BIG_COLOURS = ['#fde68aff', '#bae6fdff', '#bbf7d0ff', '#fecdd3ff', '#ddd6feff'];

/** A big book (« Gros livres »: 120 interior pages by default), each page its own background colour. */
export function bigBook(interiorPages = 120): BookWithPages {
  const b = createBook({
    title: 'Le très long voyage',
    author: 'gente personne',
    shape: 'square',
    interiorPages,
    now: NOW,
    newId: counter(SHAPES.length + 1),
  });
  const pages = b.pages.map((p, i) => ({
    ...p,
    draw: { ...p.draw, canvas: { ...p.draw.canvas, background: BIG_COLOURS[i % BIG_COLOURS.length] } },
  }));
  return { ...b, pages };
}

/** A complete render preset for the fixtures' manifests. Not the reader's default preset
 *  (`packages/book-reader/presets/default.json`): some of its values differ from it. */
export const FIXTURE_PRESET: RenderPreset = {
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
    gutterCm: 1.5,
  },
  materials: {
    cover: { roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.12, grain: 0.25 },
    paper: { roughness: 0.92, backDarken: 0.03 },
    edges: { roughness: 0.85 },
    gutterShadow: 0.18,
    turnShadow: 0.35,
    curlShadow: 0.22,
  },
  softCover: {
    thicknessCm: 0.03,
    stiffness: 1.6,
    print: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.3, grain: 0.02 },
    paper: { roughness: 0.92, clearcoat: 0, clearcoatRoughness: 0.5, grain: 0.06 },
  },
  staples: {
    count: 2,
    inset: 0.25,
    lengthCm: 1.2,
    wireCm: 0.07,
    color: '#c5c9cf',
    roughness: 0.3,
    shine: 2,
    shadow: 0.5,
  },
  perfectBound: { riseCm: 0.12, reachCm: 1.4 },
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
    landing: 0.5,
    followMs: 70,
    deadZone: 0.04,
    grabZone: 0.5,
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

/** The manifest of the square book bound `kind` (stapled: the soft book, its textures without a spine; perfect bound:
 *  the perfect book, no board) around these textures and sounds (no sound: `null`): its sheets from its pages (the
 *  covers and two pages a sheet, as the reader checks). */
export function fixtureManifest(
  textures: BookManifest['textures'],
  sound: BookManifest['sound'] = null,
  kind: BindingKind = 'hardcover',
): BookManifest {
  const { book } = kind === 'stapled' ? stapledBook() : kind === 'perfectBound' ? perfectBook(4) : squareBook();
  const soft = isSoft(book);
  return {
    manifestVersion: MANIFEST_VERSION,
    title: book.title,
    author: book.author,
    lang: book.language,
    format: book.format,
    binding: book.binding,
    cover: soft ? null : book.cover,
    sheets: Math.max(1, Math.ceil((textures.pages.length - 2) / 2)),
    textures: hasSpine(book) ? textures : { ...textures, spine: null },
    sound,
    text: [{ pageIndex: 1, plain: 'Tout là-haut, au-dessus des toits…' }],
    presentation: book.presentation,
    preset: FIXTURE_PRESET,
    build: { hash: 'local', extensionVersion: '0.2.0', date: NOW.toISOString() },
  };
}
