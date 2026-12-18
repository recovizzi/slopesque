// What the schemas share. A field always written is required (nullable when empty), never optional; every object is
// strict.
import { z } from 'zod';

/** `#RRGGBB`, upper or lower case. */
export const HexColourSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** A content address (SHA-256, lower-case hexadecimal): an asset of the book. */
export const AssetIdSchema = z.string().regex(/^[0-9a-f]{64}$/);
/** An opaque content fingerprint, as the host computes it. */
export const HashSchema = z.string().min(1).max(128);
export const IsoSchema = z.iso.datetime();
/** The longest name a person gives (a book's title, its author, a page, a sound, a font). */
export const NAME_MAX = 120;
/** A name a person gave (a book, a page, a sound, a font). */
export const NameSchema = z.string().min(1).max(NAME_MAX);
export const UnitSchema = z.number().min(0).max(1);
export const PositiveSchema = z.number().positive();
export const CountSchema = z.number().int().min(0);
export const VersionSchema = z.string().regex(/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/);

export const LANGUAGES = ['fr', 'en'] as const;
export const LanguageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof LanguageSchema>;

/** A layer's id: the drawing's own (short, random). */
export const LayerIdSchema = z.string().min(1).max(64);

/** At most this many print alerts marked « Contrôlé », in a page or in the book. */
export const MAX_CHECKED = 500;
/** The keys of print alerts marked « Contrôlé » (print-check/keys.ts). */
export const CheckedSchema = z.array(z.string().min(1).max(240)).max(MAX_CHECKED);
