// What an operation that a limit may refuse gives back: the refusal (worded by the editor) or the new document.
import type { DrawDocument } from './types.js';

/** Why an operation was refused: the profile's layer limit of a level (« 10 calques au plus (10/10) ») or of the
 *  whole project (`allLayers`: « 40 calques au plus dans le projet (40/40) »; `count`: the layers there are), the
 *  strokes of one ink layer (`inkStrokes`), or one of its animation limits — the frames (`count`: the frames there
 *  would be), the total length (`ms`: the length there would be), the side of an animated canvas — or no animation at
 *  all in the profile. `bytes` is the project's weight limit (`count`: what it would weigh). Of the evolutions and
 *  the compositions: `depth` (« 3 niveaux de composition au plus »), `steps` (« 8 étapes au plus »), `between` (a
 *  change of an evolving field on a frame that is not a step: « Image intermédiaire — modifiez le Début ou la Fin »),
 *  `comp` (no composition in the profile); `locked` and `spans` (a locked layer, layers of different spans: « Animer
 *  ensemble » takes the same span, like « Mixer »); `stillLevel` (an animated layer pasted into a still level: « Un
 *  calque animé se colle dans une animation »). */
export type Refusal =
  | { kind: 'layers' | 'allLayers' | 'inkStrokes'; limit: number; count: number }
  | { kind: 'depth' | 'steps'; limit: number }
  | { kind: 'between' | 'comp' | 'locked' | 'spans' | 'stillLevel' }
  | { kind: 'frames'; limit: number; count: number }
  | { kind: 'duration'; limit: number; ms: number }
  | { kind: 'side'; limit: number; width: number; height: number }
  | { kind: 'bytes'; limit: number; count: number }
  | { kind: 'animation' };

/** No animation in the profile. */
export const NO_ANIMATION: Refusal = { kind: 'animation' };

/** More layers than a level of the profile takes (`count`: the layers there are). */
export const layersRefusal = (limit: number, count: number): Refusal => ({ kind: 'layers', limit, count });

/** A canvas whose side is longer than an animation's. */
export const sideRefusal = (limit: number, width: number, height: number): Refusal => ({
  kind: 'side',
  limit,
  width,
  height,
});

/** The result of an operation that a limit may refuse (the others return the document). */
export type OpResult<T extends object = object> =
  ({ ok: true; doc: DrawDocument } & T) | { ok: false; refusal: Refusal };
