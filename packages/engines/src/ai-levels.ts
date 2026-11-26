// The robots' levels and random source, shared by the Tarot, Hold'em and Coinche robots.
export type Level = 'facile' | 'moyen' | 'fort';
export const LEVELS: Record<Level, string> = { facile: 'Facile', moyen: 'Moyen', fort: 'Fort' };
export type Rng = () => number;
