// The keys of the print check's alerts and their « Contrôlé » mark (spec F-097e; R3-07). A key names one alert — never
// its rule alone —: its rule, what it measures, rounded, and the layer at fault (the top-level one last), so a defect
// that changes gets another key and comes back unchecked, and a defect fixed leaves no alert. Rounded: the sides past
// the safety zone, the short sides at the bleed, the hinge's side, the dpi to the ten below, a stroke to 0.05 pt, a
// text's size to the half point below; the book's lines, its interior pages. The keys checked live with what they are
// about: a page's in the page (`checked`), the book's in the book; a page's go with their layer, never otherwise.
import { MAX_CHECKED } from '../schema/common.js';
import type { Side } from './zones.js';

export { MAX_CHECKED };

const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left'];

/** « top+left »: the sides, always in the same order (none: « - »). */
export const sidesKey = (sides: readonly Side[]): string => SIDES.filter(s => sides.includes(s)).join('+') || '-';

/** The dpi to the ten below (240 for 247). */
export const dpiKey = (dpi: number): string => String(Math.floor(dpi / 10 + 1e-9) * 10);

/** A stroke to the nearest 0.05 pt (« 0.20 »). */
export const strokeKey = (pt: number): string => (Math.round(pt / 0.05) * 0.05).toFixed(2);

/** A text's size to the half point below (« 9.5 »). */
export const sizeKey = (pt: number): string => String(Math.floor(pt * 2 + 1e-9) / 2);

/** The key of a page's alert: its rule, its measure, the layers at fault (the top-level one last). */
export const alertKey = (rule: string, measure: string, ...layers: readonly string[]): string =>
  [rule, measure, ...layers].join(':');

/** The key of one of the book's lines: its rule and the interior pages it measured. */
export const bookAlertKey = (rule: string, interiorPages: number): string => `${rule}:${interiorPages}`;

/** The keys with `key` checked, or unchecked when it was (a new list; the oldest let go past `MAX_CHECKED`). */
export const toggleKey = (keys: readonly string[], key: string): string[] =>
  keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key].slice(-MAX_CHECKED);

/** The keys still about a layer of `layerIds` (a page's top-level layers), each once: a key goes with its layer. */
export function keptKeys(keys: readonly string[], layerIds: Iterable<string>): string[] {
  const ids = [...layerIds];
  return [...new Set(keys)].filter(k => ids.some(id => k.endsWith(`:${id}`)));
}
