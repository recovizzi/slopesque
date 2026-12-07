// What an activity saved in the room's rules (jsonb), read again: field by field, so that one field that does not fit
// what this version expects (a value saved by another version, an edit by hand) falls back to its default and leaves
// the others as they were saved.
import type { z } from 'zod';

/** A saved object read field by field with `shape` (one schema per field): a field that is absent or does not parse
 *  is left out (its default applies); anything that is not an object reads as `{}`. `keepUnknown`: the fields `shape`
 *  does not name come along as saved (a settings object other versions add keys to). */
export function readSaved<S extends Record<string, z.ZodType>>(
  shape: S,
  raw: unknown,
  keepUnknown = false,
): { [K in keyof S]?: z.output<S[K]> } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const saved: Record<string, unknown> = raw as Record<string, unknown>;
  const out: Record<string, unknown> = keepUnknown ? { ...saved } : {};
  for (const [key, schema] of Object.entries(shape)) {
    delete out[key];
    const field = schema.safeParse(saved[key]);
    if (field.success && field.data !== undefined) out[key] = field.data;
  }
  return out as { [K in keyof S]?: z.output<S[K]> };
}
