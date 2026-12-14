// The document's fonts (design.md § 14; spec « Texte et polices »): sixteen families bundled with the editor, each in
// its folder with its licence (README.md: the packages they come from), the handwritten ones first, the six easy to
// read for children last (FONT_KEYS' order). A family: its CSS name (declared by load.ts with FontFace, then painted
// with), its label and kind in the font list, its files (woff2, by weight: a variable file covers a range) and its
// licence's URL. Imported with `?url`, Vite emits them into the build, under `fonts/<key>/` (vite.config.ts). The SVG
// export embeds the files a text uses (`fontFiles`, `fontBytes`). A text may also be written in a font its host
// brings (`book:<family>`, a book's imported font): its faces are the host's, declared in the page's fonts by it.
import { FONT_KEYS, type FontKey, type TextFont } from '@slopesque/draw';
import andika400 from './andika/andika-latin-400-normal.woff2?url';
import andika700 from './andika/andika-latin-700-normal.woff2?url';
import andikaLicence from './andika/OFL.txt?url';
import atkinson400 from './atkinson/atkinson-hyperlegible-latin-400-normal.woff2?url';
import atkinson700 from './atkinson/atkinson-hyperlegible-latin-700-normal.woff2?url';
import atkinsonLicence from './atkinson/OFL.txt?url';
import balooWght from './baloo/baloo-2-latin-wght-normal.woff2?url';
import balooLicence from './baloo/OFL.txt?url';
import bebas400 from './bebas/bebas-neue-latin-400-normal.woff2?url';
import bebasLicence from './bebas/OFL.txt?url';
import caveatWght from './caveat/caveat-latin-wght-normal.woff2?url';
import caveatLicence from './caveat/OFL.txt?url';
import fredokaWght from './fredoka/fredoka-latin-wght-normal.woff2?url';
import fredokaLicence from './fredoka/OFL.txt?url';
import inter400 from './inter/inter-latin-400-normal.woff2?url';
import inter700 from './inter/inter-latin-700-normal.woff2?url';
import interLicence from './inter/OFL.txt?url';
import lexend400 from './lexend/lexend-latin-400-normal.woff2?url';
import lexend700 from './lexend/lexend-latin-700-normal.woff2?url';
import lexendLicence from './lexend/OFL.txt?url';
import loraWght from './lora/lora-latin-wght-normal.woff2?url';
import loraLicence from './lora/OFL.txt?url';
import markerLicence from './marker/LICENSE.txt?url';
import marker400 from './marker/permanent-marker-latin-400-normal.woff2?url';
import monoWght from './mono/jetbrains-mono-latin-wght-normal.woff2?url';
import monoLicence from './mono/OFL.txt?url';
import nunito400 from './nunito/nunito-latin-400-normal.woff2?url';
import nunito700 from './nunito/nunito-latin-700-normal.woff2?url';
import nunitoLicence from './nunito/OFL.txt?url';
import pacificoLicence from './pacifico/OFL.txt?url';
import pacifico400 from './pacifico/pacifico-latin-400-normal.woff2?url';
import patrickLicence from './patrick/OFL.txt?url';
import patrick400 from './patrick/patrick-hand-latin-400-normal.woff2?url';
import playfairLicence from './playfair/OFL.txt?url';
import playfairWght from './playfair/playfair-display-latin-wght-normal.woff2?url';
import playpenLicence from './playpen/OFL.txt?url';
import playpen400 from './playpen/playpen-sans-latin-400-normal.woff2?url';
import playpen700 from './playpen/playpen-sans-latin-700-normal.woff2?url';

export interface FontFile {
  url: string;
  /** Its weights, as a CSS `font-weight` descriptor: « 400 », or a variable file's range « 400 700 ». */
  weight: string;
}

export interface FontFamily {
  key: FontKey;
  /** The CSS family name, declared by the loader (it shadows a font of the system with the same name). */
  family: string;
  /** The generic family the browser falls back to (a character the subset lacks). */
  generic: 'cursive' | 'sans-serif' | 'serif' | 'monospace';
  label: string;
  /** What it looks like, in the font list (« Manuscrite », « Affiche »). */
  kind: string;
  handwritten: boolean;
  files: readonly FontFile[];
  /** Its licence's text, shipped beside it, and the licence's name. */
  licence: string;
  licenceName: string;
}

const OFL = 'SIL Open Font License 1.1';
type Entry = Omit<FontFamily, 'key' | 'licenceName'> & { licenceName?: string };

const ENTRIES: Record<FontKey, Entry> = {
  caveat: {
    family: 'Caveat',
    generic: 'cursive',
    label: 'Caveat',
    kind: 'Manuscrite',
    handwritten: true,
    files: [{ url: caveatWght, weight: '400 700' }],
    licence: caveatLicence,
  },
  patrick: {
    family: 'Patrick Hand',
    generic: 'cursive',
    label: 'Patrick Hand',
    kind: 'Manuscrite',
    handwritten: true,
    files: [{ url: patrick400, weight: '400' }],
    licence: patrickLicence,
  },
  pacifico: {
    family: 'Pacifico',
    generic: 'cursive',
    label: 'Pacifico',
    kind: 'Pinceau',
    handwritten: true,
    files: [{ url: pacifico400, weight: '400' }],
    licence: pacificoLicence,
  },
  marker: {
    family: 'Permanent Marker',
    generic: 'cursive',
    label: 'Permanent Marker',
    kind: 'Feutre',
    handwritten: true,
    files: [{ url: marker400, weight: '400' }],
    licence: markerLicence,
    licenceName: 'Apache License 2.0',
  },
  inter: {
    family: 'Inter',
    generic: 'sans-serif',
    label: 'Inter',
    kind: 'Sans empattement',
    handwritten: false,
    files: [
      { url: inter400, weight: '400' },
      { url: inter700, weight: '700' },
    ],
    licence: interLicence,
  },
  lora: {
    family: 'Lora',
    generic: 'serif',
    label: 'Lora',
    kind: 'À empattements',
    handwritten: false,
    files: [{ url: loraWght, weight: '400 700' }],
    licence: loraLicence,
  },
  playfair: {
    family: 'Playfair Display',
    generic: 'serif',
    label: 'Playfair Display',
    kind: 'Titre élégant',
    handwritten: false,
    files: [{ url: playfairWght, weight: '400 900' }],
    licence: playfairLicence,
  },
  bebas: {
    family: 'Bebas Neue',
    generic: 'sans-serif',
    label: 'Bebas Neue',
    kind: 'Affiche',
    handwritten: false,
    files: [{ url: bebas400, weight: '400' }],
    licence: bebasLicence,
  },
  fredoka: {
    family: 'Fredoka',
    generic: 'sans-serif',
    label: 'Fredoka',
    kind: 'Arrondie',
    handwritten: false,
    files: [{ url: fredokaWght, weight: '300 700' }],
    licence: fredokaLicence,
  },
  mono: {
    family: 'JetBrains Mono',
    generic: 'monospace',
    label: 'JetBrains Mono',
    kind: 'Machine à écrire',
    handwritten: false,
    files: [{ url: monoWght, weight: '100 800' }],
    licence: monoLicence,
  },
  andika: {
    family: 'Andika',
    generic: 'sans-serif',
    label: 'Andika',
    kind: 'Apprendre à lire',
    handwritten: false,
    files: [
      { url: andika400, weight: '400' },
      { url: andika700, weight: '700' },
    ],
    licence: andikaLicence,
  },
  atkinson: {
    family: 'Atkinson Hyperlegible',
    generic: 'sans-serif',
    label: 'Atkinson Hyperlegible',
    kind: 'Très lisible',
    handwritten: false,
    files: [
      { url: atkinson400, weight: '400' },
      { url: atkinson700, weight: '700' },
    ],
    licence: atkinsonLicence,
  },
  lexend: {
    family: 'Lexend',
    generic: 'sans-serif',
    label: 'Lexend',
    kind: 'Lecture aisée',
    handwritten: false,
    files: [
      { url: lexend400, weight: '400' },
      { url: lexend700, weight: '700' },
    ],
    licence: lexendLicence,
  },
  nunito: {
    family: 'Nunito',
    generic: 'sans-serif',
    label: 'Nunito',
    kind: 'Douce',
    handwritten: false,
    files: [
      { url: nunito400, weight: '400' },
      { url: nunito700, weight: '700' },
    ],
    licence: nunitoLicence,
  },
  baloo: {
    family: 'Baloo 2',
    generic: 'sans-serif',
    label: 'Baloo 2',
    kind: 'Ronde',
    handwritten: false,
    files: [{ url: balooWght, weight: '400 800' }],
    licence: balooLicence,
  },
  playpen: {
    family: 'Playpen Sans',
    generic: 'cursive',
    label: 'Playpen Sans',
    kind: 'Écriture d’écolier',
    handwritten: false,
    files: [
      { url: playpen400, weight: '400' },
      { url: playpen700, weight: '700' },
    ],
    licence: playpenLicence,
  },
};

/** The six easy to read for children (the font list's last group). */
export const EASY_FONTS: ReadonlySet<FontKey> = new Set(['andika', 'atkinson', 'lexend', 'nunito', 'baloo', 'playpen']);

/** The families, in FONT_KEYS' order (the handwritten ones first). */
export const FONTS: readonly FontFamily[] = FONT_KEYS.map(key => ({ key, licenceName: OFL, ...ENTRIES[key] }));

export const fontOf = (key: FontKey): FontFamily => FONTS.find(f => f.key === key) ?? FONTS[0];

const BOOK = 'book:';
/** A font its host brings (`book:<family>`), not one of ours. */
export const isHostFont = (f: TextFont): f is `book:${string}` => f.startsWith(BOOK);
/** A host's font's family name. */
export const hostFamily = (f: `book:${string}`) => f.slice(BOOK.length);
/** The bundled font of a text's font (Inter for a host's: what its fallback is measured like until it is ready). */
export const bundledOf = (f: TextFont): FontKey => (isHostFont(f) ? 'inter' : f);

/** A font's name in a list: a bundled one's label, a host's family. */
export const fontLabel = (f: TextFont) => (isHostFont(f) ? hostFamily(f) : fontOf(f).label);

/** The CSS `font-family` of a font: its family, then its generic one (a host's: its family, quotes and backslashes
 *  left out, then sans-serif). */
export const fontStack = (f: TextFont) =>
  isHostFont(f)
    ? `'${hostFamily(f).replace(/['"\\]/g, '')}', sans-serif`
    : `'${fontOf(f).family}', ${fontOf(f).generic}`;

/** Each font's CSS `font-family`. */
export const FONT_FAMILIES = Object.fromEntries(FONT_KEYS.map(k => [k, fontStack(k)])) as Readonly<
  Record<FontKey, string>
>;

/** The files of a font (the SVG export embeds them: `@font-face`, the woff2 in base64). */
export const fontFiles = (key: FontKey): readonly FontFile[] => fontOf(key).files;

/** The bytes of each file of a font, fetched from the build (a failure rejects). */
export const fontBytes = (key: FontKey): Promise<{ file: FontFile; bytes: ArrayBuffer }[]> =>
  Promise.all(
    fontFiles(key).map(async file => {
      const r = await fetch(file.url);
      if (!r.ok) throw new Error(`font ${key}: HTTP ${r.status}`);
      return { file, bytes: await r.arrayBuffer() };
    }),
  );
