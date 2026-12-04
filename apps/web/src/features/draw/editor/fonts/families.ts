// The document's fonts (design.md § 14; spec « Texte et polices »): ten families bundled with the editor, each in its
// folder with its licence (README.md: the packages they come from), the handwritten ones first (FONT_KEYS' order). A
// family: its CSS name (declared by load.ts with FontFace, then painted with), its label and kind in the font list,
// its files (woff2, by weight: a variable file covers a range) and its licence's URL. Imported with `?url`, Vite
// emits them into the build, under `fonts/<key>/` (vite.config.ts). The SVG export embeds the files a text uses
// (`fontFiles`, `fontBytes`).
import { FONT_KEYS, type FontKey } from '@slopesque/draw';
import bebas400 from './bebas/bebas-neue-latin-400-normal.woff2?url';
import bebasLicence from './bebas/OFL.txt?url';
import caveatWght from './caveat/caveat-latin-wght-normal.woff2?url';
import caveatLicence from './caveat/OFL.txt?url';
import fredokaWght from './fredoka/fredoka-latin-wght-normal.woff2?url';
import fredokaLicence from './fredoka/OFL.txt?url';
import inter400 from './inter/inter-latin-400-normal.woff2?url';
import inter700 from './inter/inter-latin-700-normal.woff2?url';
import interLicence from './inter/OFL.txt?url';
import loraWght from './lora/lora-latin-wght-normal.woff2?url';
import loraLicence from './lora/OFL.txt?url';
import markerLicence from './marker/LICENSE.txt?url';
import marker400 from './marker/permanent-marker-latin-400-normal.woff2?url';
import monoWght from './mono/jetbrains-mono-latin-wght-normal.woff2?url';
import monoLicence from './mono/OFL.txt?url';
import pacificoLicence from './pacifico/OFL.txt?url';
import pacifico400 from './pacifico/pacifico-latin-400-normal.woff2?url';
import patrickLicence from './patrick/OFL.txt?url';
import patrick400 from './patrick/patrick-hand-latin-400-normal.woff2?url';
import playfairLicence from './playfair/OFL.txt?url';
import playfairWght from './playfair/playfair-display-latin-wght-normal.woff2?url';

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
};

/** The families, in FONT_KEYS' order (the handwritten ones first). */
export const FONTS: readonly FontFamily[] = FONT_KEYS.map(key => ({ key, licenceName: OFL, ...ENTRIES[key] }));

export const fontOf = (key: FontKey): FontFamily => FONTS.find(f => f.key === key) ?? FONTS[0];

/** The CSS `font-family` of a font: its family, then its generic one. */
export const fontStack = (key: FontKey) => `'${fontOf(key).family}', ${fontOf(key).generic}`;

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
