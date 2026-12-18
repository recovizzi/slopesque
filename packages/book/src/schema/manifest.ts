// The manifest of an exported or published book: what the reader reads (without zod, in its own bundle); the server
// checks it with this schema, its current form only. The reader accepts a range of `manifestVersion`s.
import { z } from 'zod';
import { CountSchema, HashSchema, IsoSchema, LanguageSchema, NameSchema, UnitSchema, VersionSchema } from './common.js';
import { BindingSchema, CoverGeometrySchema, FormatSchema } from './format.js';
import { PresentationSchema } from './presentation.js';
import { RenderPresetSchema } from './preset.js';
import { SOUND_KINDS } from './sound.js';

/** 2: the binding (`binding`; a soft book's `cover` and `textures.spine` null). */
export const MANIFEST_VERSION = 2;

/** A texture: where it is (a `data:` URI in a single file, a relative path in an archive, a fingerprint online). */
export const TextureRefSchema = z.strictObject({
  full: z.string().min(1),
  low: z.string().min(1),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});
export type TextureRef = z.infer<typeof TextureRefSchema>;

export const ManifestSoundSchema = z
  .strictObject({
    sounds: z.array(
      z.strictObject({ id: z.string().min(1), src: z.string().min(1), kind: z.enum(SOUND_KINDS), volume: UnitSchema }),
    ),
    cues: z.array(
      z.strictObject({
        pageIndex: CountSchema,
        ambiance: z.string().min(1).nullable(),
        silence: z.boolean(),
        effect: z.string().min(1).nullable(),
      }),
    ),
    crossfadeMs: CountSchema,
    duckRatio: UnitSchema,
    effectQueueMax: z.number().int().min(1),
    pageTurnSound: z.boolean(),
    /** The sound of `sounds` the page turn plays; null: the reader's own rustle. */
    pageTurnSoundId: z.string().min(1).nullable(),
    defaultVolume: UnitSchema,
  })
  .refine(s => s.pageTurnSoundId === null || s.sounds.some(x => x.id === s.pageTurnSoundId), {
    path: ['pageTurnSoundId'],
    message: 'aucun son de sound.sounds',
  });

export const BookManifestSchema = z.strictObject({
  manifestVersion: z.literal(MANIFEST_VERSION),
  title: NameSchema,
  author: z.string().min(1).max(120),
  lang: LanguageSchema,
  format: FormatSchema,
  binding: BindingSchema,
  /** The cover's geometry the cover textures were drawn with (their wrap folds over the boards' edges); null: a soft
   *  cover, which has no board. */
  cover: CoverGeometrySchema.nullable(),
  sheets: z.number().int().min(1),
  textures: z.strictObject({
    pages: z.array(TextureRefSchema),
    /** null: a soft cover, which has no spine. */
    spine: TextureRefSchema.nullable(),
    endpapers: z.array(TextureRefSchema),
  }),
  /** Always written: `null` when the book has no sound. */
  sound: ManifestSoundSchema.nullable(),
  /** The pages' text, for assistive technology. */
  text: z.array(z.strictObject({ pageIndex: CountSchema, plain: z.string() })),
  presentation: PresentationSchema,
  preset: RenderPresetSchema,
  build: z.strictObject({ hash: HashSchema, extensionVersion: VersionSchema, date: IsoSchema }),
});
export type BookManifest = z.infer<typeof BookManifestSchema>;
