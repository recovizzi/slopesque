// The render preset (spec « Préréglages de rendu », F-106, T-061): the default one, versioned with the engine
// (`presets/default.json`), and a book's overrides put over it, group by group (the author changes a group whole), by
// `@slopesque/book`'s rule (its zod-free entry: the engine carries no schema).
import type { RenderPreset } from '@slopesque/book';
import DEFAULT from '../presets/default.json' with { type: 'json' };

export { resolvePreset } from '@slopesque/book/reader-rules';

export const DEFAULT_PRESET: RenderPreset = DEFAULT as RenderPreset;
