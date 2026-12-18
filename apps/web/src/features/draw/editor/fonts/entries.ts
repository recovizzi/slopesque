// The bundled families' data (families.ts reads it): each one's CSS name, generic family, label and kind in the font
// list, its files (woff2, by weight: a variable file covers a range) and its licence's text, imported with `?url` (Vite
// emits them into the build, under `fonts/<key>/`).
import type { FontKey } from '@slopesque/draw';
import type { FontFamily } from './families';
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

export const OFL = 'SIL Open Font License 1.1';
type Entry = Omit<FontFamily, 'key' | 'licenceName'> & { licenceName?: string };

export const ENTRIES: Record<FontKey, Entry> = {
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
