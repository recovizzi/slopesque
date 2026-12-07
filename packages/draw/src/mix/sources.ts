// What the mix plans share: the layers a mix takes and why a plan is refused (worded by the editor).
import type { DrawDocument, Id, Layer } from '../types.js';

export type MixReason = 'few' | 'locked' | 'frames' | 'zone' | 'spans' | 'disabled' | 'vectors-only' | 'empty';

export type Refused = { kind: 'refused'; reason: MixReason };

/** The layers a mix takes: the chosen ones shown, in the document's order (bottom first). */
export const mixSources = (doc: DrawDocument, ids: readonly Id[]): Layer[] =>
  doc.layers.filter(l => ids.includes(l.id) && !l.hidden);
