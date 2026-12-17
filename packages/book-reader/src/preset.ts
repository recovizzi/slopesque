// The render preset (spec « Préréglages de rendu », F-106, T-061): the default one, versioned with the engine
// (`presets/default.json`), and a book's overrides put over it, group by group (the author changes a group whole). The
// rule is `@slopesque/book`'s `resolvePreset`, written again here so that the engine does not carry the schemas (zod).
import type { RenderOverrides, RenderPreset } from '@slopesque/book';
import DEFAULT from '../presets/default.json' with { type: 'json' };

export const DEFAULT_PRESET: RenderPreset = DEFAULT as RenderPreset;

/** The preset a book is shown with: the default, its groups replaced by the overrides' ones. */
export function resolvePreset(overrides: RenderOverrides | null, base: RenderPreset = DEFAULT_PRESET): RenderPreset {
  return { ...structuredClone(base), ...(overrides ? structuredClone(overrides) : {}) };
}
