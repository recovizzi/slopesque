// The default names of new layers (French: they are shown as written) and their numbering: « Rectangle 1 »,
// « Rectangle 2 », « Encre 1 »… A layer keeps its name until it is renamed.
import { NAME_MAX } from './schema/parts.js';
import type { BackgroundKey } from './palette.js';
import type { FormatKey, Layer, LayerKind, ShapeKind } from './types.js';

export const LAYER_NAMES: Readonly<Record<LayerKind, string>> = {
  vector: 'Vecteur',
  shape: 'Forme',
  text: 'Texte',
  ink: 'Encre',
  image: 'Image',
  frames: 'Animation',
  zone: 'Zone floue',
  rich: 'Texte riche',
  comp: 'Composition',
};

export const SHAPE_NAMES: Readonly<Record<ShapeKind, string>> = {
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  triangle: 'Triangle',
  polygon: 'Polygone',
  star: 'Étoile',
  heart: 'Cœur',
  bubble: 'Bulle',
  line: 'Ligne',
  arrow: 'Flèche',
};

/** The formats' and the backgrounds' names (the creation window, « Toile et format »). */
export const FORMAT_NAMES: Readonly<Record<FormatKey, string>> = {
  free: 'Libre',
  square: 'Carré',
  wide: '16:9',
  sticker: 'Sticker',
  emoji: 'Emoji',
  trump: 'Atout',
  back: 'Dos de carte',
  fixed: 'Format fixe',
};

export const BACKGROUND_NAMES: Readonly<Record<BackgroundKey, string>> = {
  white: 'Blanc',
  black: 'Noir',
  cream: 'Crème',
  sky: 'Bleu clair',
  transparent: 'Transparent',
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** « <base> <n> », n one more than the highest number already used with that base (1 for the first); `bare`: the
 *  first is « <base> » alone (counted as 1). */
export function nextName(layers: readonly Layer[], base: string, bare = false): string {
  const re = new RegExp(`^${escape(base)} (\\d+)$`);
  let n = 0;
  for (const l of layers) {
    const m = re.exec(l.name);
    if (m) n = Math.max(n, Number(m[1]));
    else if (l.name === base) n = Math.max(n, 1);
  }
  return bare && n === 0 ? base : `${base} ${n + 1}`;
}

/** A duplicate's name. */
export const copyName = (name: string) => `${name} (copie)`.slice(0, NAME_MAX);
