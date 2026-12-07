// « Flouter une zone » (spec « Pot, pipette, toile, zone floue »): a zone layer blurs or pixelates what is painted
// under it, never changing it; its shape (rectangle, ellipse), its effect and its amount stay adjustable.
import type { DrawDocument, Id, ZoneLayer } from '../types.js';
import { updateLayer } from '../layer-update.js';

export type ZoneSettings = Pick<ZoneLayer, 'shape' | 'mode' | 'amount'>;

/** The amount of a zone: a blur's radius, a pixel's side (canvas px). */
export const ZONE_AMOUNT = { min: 2, max: 64, initial: 16 } as const;

const clampAmount = (n: number) =>
  Number.isFinite(n) ? Math.max(ZONE_AMOUNT.min, Math.min(ZONE_AMOUNT.max, Math.round(n))) : ZONE_AMOUNT.initial;

/** Some settings of an unlocked zone layer (the same document when it is none, or nothing changes). */
export function setZone(doc: DrawDocument, id: Id, patch: Partial<ZoneSettings>): DrawDocument {
  return updateLayer(doc, id, l => {
    if (l.kind !== 'zone' || l.locked) return l;
    const shape = patch.shape ?? l.shape;
    const mode = patch.mode ?? l.mode;
    const amount = patch.amount === undefined ? l.amount : clampAmount(patch.amount);
    return shape === l.shape && mode === l.mode && amount === l.amount ? l : { ...l, shape, mode, amount };
  });
}
