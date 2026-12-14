// The print check's sentences (spec F-097: each risk said in one sentence), in French: a layer named by its kind and
// its name (« Le texte « Titre » », « L’image « Photo » »), agreed in gender.
import type { Layer } from '../draw-seam.js';

/** How a kind of layer is named, and whether it is feminine. */
const KINDS: Readonly<Record<Layer['kind'], { noun: string; feminine: boolean }>> = {
  text: { noun: 'Le texte', feminine: false },
  rich: { noun: 'Le texte', feminine: false },
  image: { noun: 'L’image', feminine: true },
  shape: { noun: 'La forme', feminine: true },
  vector: { noun: 'Le dessin', feminine: false },
  ink: { noun: 'Le dessin', feminine: false },
  frames: { noun: 'L’animation', feminine: true },
  zone: { noun: 'La zone floue', feminine: true },
  comp: { noun: 'La composition', feminine: true },
};

/** A number as French writes it: at most `decimals` decimals, a comma. */
export const frNumber = (n: number, decimals = 1): string =>
  (Math.round(n * 10 ** decimals) / 10 ** decimals).toString().replace('.', ',');

/** The words that name a layer and agree with it. */
function subject(l: Layer) {
  const k = KINDS[l.kind];
  return { the: `${k.noun} « ${l.name} »`, it: k.feminine ? 'elle' : 'il', e: k.feminine ? 'e' : '' };
}

export const safeSentence = (l: Layer): string => {
  const s = subject(l);
  return `${s.the} entre dans la zone de sécurité : ${s.it} pourrait être coupé${s.e} à l’impression.`;
};

export const bleedSentence = (l: Layer): string =>
  `${subject(l).the} touche le bord sans aller jusqu’au bout du fond perdu : un liseré blanc pourrait apparaître à la coupe.`;

export const resolutionSentence = (l: Layer, dpi: number, strong: boolean): string => {
  const s = subject(l);
  return `${s.the} n’a que ${Math.floor(dpi)} dpi à cette taille : ${s.it} sera${strong ? ' très' : ''} flou${s.e} à l’impression (300 dpi conseillés).`;
};

export const hingeSentence = (l: Layer): string => {
  const s = subject(l);
  return `${s.the} est dans la charnière : ${s.it} sera plié${s.e} à l’ouverture du livre.`;
};

export const strokeSentence = (l: Layer, pt: number): string =>
  `${subject(l).the} a un trait de ${frNumber(pt, 2)} pt : sous 0,25 pt, il risque de ne pas s’imprimer.`;

export const textSizeSentence = (l: Layer, pt: number, min: number): string =>
  `Texte trop petit pour un jeune lecteur : « ${l.name} » descend à ${frNumber(pt)} pt (${frNumber(min)} pt au moins).`;
