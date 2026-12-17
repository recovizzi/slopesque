// The schemas: every one is strict, every field written is required, the values are bounded.
import { describe, expect, it } from 'vitest';
import { BookSchema, FontRefSchema } from './schema/book.js';
import { HexColourSchema } from './schema/common.js';
import { FormatSchema, CoverGeometrySchema } from './schema/format.js';
import { BookManifestSchema } from './schema/manifest.js';
import { BookSettingsSchema, DEFAULT_SETTINGS, ProjectMetaSchema } from './schema/meta.js';
import { PageRefSchema, PageSchema } from './schema/page.js';
import { BackgroundSchema, backgroundOfKind, PresentationSchema, STAGE_SWATCHES } from './schema/presentation.js';
import { RenderOverridesSchema, RenderPresetSchema } from './schema/preset.js';
import { EMPTY_SOUND_PLAN, PageSoundCueSchema, SoundPlanSchema, SoundSchema } from './schema/sound.js';
import { book, json, manifest, pages, PRESET, sound, ulid } from './test-support.js';

/** Every direct field of the object, removed one at a time: each must be refused. */
function requiredFields(schema: { safeParse(x: unknown): { success: boolean } }, value: Record<string, unknown>) {
  for (const key of Object.keys(value)) {
    const { [key]: _gone, ...rest } = value;
    expect(schema.safeParse(rest).success, `${key} is required`).toBe(false);
  }
  expect(schema.safeParse({ ...value, extra: 1 }).success, 'strict').toBe(false);
}

describe('book', () => {
  it('accepts a book and gives back what it read', () => {
    const b = book();
    expect(BookSchema.parse(b)).toEqual(b);
  });
  it('requires every field and refuses an extra one', () => requiredFields(BookSchema, book()));
  it.each([
    ['an empty title', { title: '' }],
    ['a slug with a capital', { slug: 'Pipo' }],
    ['a slug with a space', { slug: 'a b' }],
    ['a language not offered', { language: 'de' }],
    ['a future version', { schemaVersion: 3 }],
    ['an id that is no ULID', { id: 'abc' }],
    ['a last page that is no ULID', { lastEditedPageId: 'x' }],
    ['a date that is no date', { createdAt: 'yesterday' }],
    [
      'a publication with a bad name',
      {
        publish: {
          bookId: crypto.randomUUID(),
          name: 'Pipo',
          lastAt: '2026-12-14T10:00:00Z',
          lastBuildHash: 'h',
          expiresAt: '2027-01-14T10:00:00Z',
        },
      },
    ],
    [
      'a publication with a bad id',
      {
        publish: {
          bookId: 'k3m9x2p7qd',
          name: 'pipo-nuage',
          lastAt: '2026-12-14T10:00:00Z',
          lastBuildHash: 'h',
          expiresAt: '2027-01-14T10:00:00Z',
        },
      },
    ],
    ['a size of zero', { defaults: { ...book().defaults, fontSizePt: 0 } }],
    ['a colour without its hash', { defaults: { ...book().defaults, textColor: '222222' } }],
    ['an unknown built-in font', { defaults: { ...book().defaults, fontFamily: { kind: 'builtin', key: 'comic' } } }],
    ['endpapers of a colour with no colour', { endpapers: { mode: 'color' } }],
    ['a custom spine with no text', { spine: { mode: 'custom', color: null } }],
  ])('refuses %s', (_, patch) => expect(BookSchema.safeParse({ ...book(), ...patch }).success).toBe(false));
  it('accepts a published book', () => {
    const publish = {
      bookId: crypto.randomUUID(),
      name: 'pipo-le-nuage',
      lastAt: '2026-12-14T10:00:00Z',
      lastBuildHash: 'h',
      expiresAt: '2027-01-14T10:00:00Z',
    };
    expect(BookSchema.safeParse({ ...book(), publish }).success).toBe(true);
    requiredFields(BookSchema.shape.publish.unwrap(), publish);
  });
  it('knows the two sorts of font', () => {
    expect(FontRefSchema.safeParse({ kind: 'builtin', key: 'lora' }).success).toBe(true);
    expect(FontRefSchema.safeParse({ kind: 'book', family: 'Ma police' }).success).toBe(true);
    expect(FontRefSchema.safeParse({ kind: 'book' }).success).toBe(false);
  });
  it('refuses a non-finite number', () => {
    for (const bad of [NaN, Infinity, -Infinity])
      expect(BookSchema.safeParse({ ...book(), cover: { ...book().cover, wrapMm: bad } }).success).toBe(false);
  });
});

describe('format and cover', () => {
  const { format, cover } = book();
  it('are strict and complete', () => {
    requiredFields(FormatSchema, format);
    requiredFields(CoverGeometrySchema, cover);
    requiredFields(FormatSchema.shape.trimMm, format.trimMm);
    requiredFields(FormatSchema.shape.safeMm, format.safeMm);
  });
  it.each([
    [{ shape: 'round' }],
    [{ marginProfile: 'bleed' }],
    [{ trimMm: { w: 0, h: 10 } }],
    [{ trimMm: { w: 10, h: -1 } }],
    [{ bleedMm: -1 }],
    [{ safeMm: { outer: -1, inner: 1 } }],
  ])('refuses %j', patch => expect(FormatSchema.safeParse({ ...format, ...patch }).success).toBe(false));
  it('refuses a board with no thickness', () =>
    expect(CoverGeometrySchema.safeParse({ ...cover, boardMm: 0 }).success).toBe(false));
});

describe('page', () => {
  const page = pages()[1];
  const ref = book().pages[1];
  it('accepts a page, and its reference', () => {
    expect(PageSchema.safeParse(json(page)).success).toBe(true);
    expect(PageRefSchema.safeParse(ref).success).toBe(true);
  });
  it('requires every field', () => {
    requiredFields(PageSchema, json(page));
    requiredFields(PageRefSchema, ref);
    requiredFields(PageRefSchema.shape.printAlerts, ref.printAlerts);
  });
  it.each([
    [{ role: 'back' }],
    [{ schemaVersion: 2 }],
    [{ name: '' }],
    [{ mainText: undefined }],
    [{ important: 'x' }],
    [{ history: { steps: [{ key: 'k', v: 1, level: [], delta: { k: 'o' } }] } }],
    [{ draw: { v: 2 } }],
    [{ updatedAt: '2026-12-14' }],
  ])('refuses %j', patch => expect(PageSchema.safeParse({ ...json(page), ...patch }).success).toBe(false));
  it('accepts kept history', () => {
    const history = { steps: [{ key: 'k', v: 2, level: ['a'], delta: { k: 'o', set: {}, drop: [] } }] };
    expect(PageSchema.safeParse({ ...json(page), history }).success).toBe(true);
  });
  it('refuses a negative count of alerts', () => {
    expect(PageRefSchema.safeParse({ ...ref, printAlerts: { warn: -1, danger: 0 } }).success).toBe(false);
    expect(PageRefSchema.safeParse({ ...ref, printAlerts: { warn: 1.5, danger: 0 } }).success).toBe(false);
  });
});

describe('sounds', () => {
  it('accept a sound and a cue, and require their fields', () => {
    const s = sound('ambiance');
    expect(SoundSchema.safeParse(s).success).toBe(true);
    requiredFields(SoundSchema, s);
    const cue = { pageId: ulid(1), ambianceSoundId: s.id, silence: false, effectSoundId: null };
    expect(PageSoundCueSchema.safeParse(cue).success).toBe(true);
    requiredFields(PageSoundCueSchema, cue);
  });
  it.each([
    [{ kind: 'music' }],
    [{ quality: 'high' }],
    [{ volume: 1.2 }],
    [{ volume: -0.1 }],
    [{ durationS: 0 }],
    [{ bytes: 1.5 }],
    [{ assetId: 'abc' }],
  ])('refuse a sound with %j', patch =>
    expect(SoundSchema.safeParse({ ...sound('effect'), ...patch }).success).toBe(false),
  );
  it('has an empty plan by default, valid and strict', () => {
    expect(SoundPlanSchema.safeParse(EMPTY_SOUND_PLAN).success).toBe(true);
    requiredFields(SoundPlanSchema, EMPTY_SOUND_PLAN);
    expect(EMPTY_SOUND_PLAN).toMatchObject({
      crossfadeMs: 2000,
      duckRatio: 0.6,
      effectQueueMax: 3,
      defaultVolume: 0.6,
    });
  });
  it.each([
    [{ duckRatio: 2 }],
    [{ effectQueueMax: 0 }],
    [{ crossfadeMs: -1 }],
    [{ crossfadeMs: 1.5 }],
    [{ defaultVolume: 1.1 }],
  ])('refuses a plan with %j', patch =>
    expect(SoundPlanSchema.safeParse({ ...EMPTY_SOUND_PLAN, ...patch }).success).toBe(false),
  );
});

describe('presentation', () => {
  const p = book().presentation;
  it('is strict and complete', () => {
    expect(PresentationSchema.safeParse(p).success).toBe(true);
    requiredFields(PresentationSchema, p);
  });
  it('knows its three backgrounds', () => {
    for (const b of [
      { kind: 'solid', color: '#112233', intensity: 'normal' },
      { kind: 'starry', density: 0.5, intensity: 'subtle' },
      { kind: 'snow', density: 1, intensity: 'normal' },
    ])
      expect(BackgroundSchema.safeParse(b).success).toBe(true);
    for (const b of [
      { kind: 'solid', intensity: 'normal' },
      { kind: 'starry', density: 2, intensity: 'subtle' },
      { kind: 'rain', density: 1, intensity: 'normal' },
      { kind: 'snow', density: 1, intensity: 'loud' },
    ])
      expect(BackgroundSchema.safeParse(b).success).toBe(false);
  });
});

describe('colours', () => {
  it('are #RRGGBB', () => {
    for (const ok of ['#000000', '#ffFFff', '#12aB9f']) expect(HexColourSchema.safeParse(ok).success).toBe(true);
    for (const bad of ['', '#fff', '#12345', '#1234567', '#12345678', 'red', '123456', '#gggggg'])
      expect(HexColourSchema.safeParse(bad).success).toBe(false);
  });
});

describe('render preset', () => {
  it('accepts the spec preset, whole, strict (the soft cover’s, the staples’ and the perfect bound block’s groups have their defaults)', () => {
    expect(RenderPresetSchema.safeParse(PRESET).success).toBe(true);
    requiredFields(
      RenderPresetSchema,
      (({ softCover: _soft, staples: _staples, perfectBound: _perfect, ...rest }) => rest)(PRESET),
    );
  });
  it('takes overrides by group', () => {
    expect(RenderOverridesSchema.safeParse({}).success).toBe(true);
    expect(RenderOverridesSchema.safeParse({ post: PRESET.post }).success).toBe(true);
    expect(RenderOverridesSchema.safeParse({ post: { vignette: 0.5 } }).success).toBe(false);
    expect(RenderOverridesSchema.safeParse({ unknown: 1 }).success).toBe(false);
  });
  it('refuses a preset of another version', () =>
    expect(RenderPresetSchema.safeParse({ ...PRESET, presetVersion: 2 }).success).toBe(false));
});

describe('settings and project meta', () => {
  it('has settings by default', () => {
    expect(BookSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
    expect(DEFAULT_SETTINGS.author.name).toBe('gente personne');
    requiredFields(BookSettingsSchema, DEFAULT_SETTINGS);
    expect(BookSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, author: { name: '' } }).success).toBe(false);
  });
  const meta = {
    id: ulid(1),
    title: 'Pipo',
    author: 'moi',
    shape: 'square',
    updatedAt: '2026-12-14T10:00:00Z',
    createdAt: '2026-12-14T10:00:00Z',
    currentPageName: 'Page 3',
    pageCount: 14,
    bytes: 1234,
    backupAt: null,
    thumb: null,
    publish: { state: 'draft', bookId: null, name: null, url: null, at: null, expiresAt: null, buildHash: null },
  };
  it('has a project meta, with a thumbnail that is a Blob or nothing', () => {
    expect(ProjectMetaSchema.safeParse(meta).success).toBe(true);
    expect(ProjectMetaSchema.safeParse({ ...meta, thumb: new Blob(['x']) }).success).toBe(true);
    expect(ProjectMetaSchema.safeParse({ ...meta, thumb: 'x' }).success).toBe(false);
    requiredFields(ProjectMetaSchema, meta);
    requiredFields(ProjectMetaSchema.shape.publish, meta.publish);
  });
  it.each([[{ shape: 'oval' }], [{ pageCount: -1 }], [{ publish: { ...meta.publish, state: 'live' } }]])(
    'refuses %j',
    patch => expect(ProjectMetaSchema.safeParse({ ...meta, ...patch }).success).toBe(false),
  );
});

describe('manifest', () => {
  it('accepts a manifest, strict, with every field written', () => {
    expect(BookManifestSchema.safeParse(manifest()).success).toBe(true);
    requiredFields(BookManifestSchema, manifest());
  });
  it('has `sound` null when the book has none, and the plan otherwise', () => {
    const sound = {
      sounds: [{ id: 's1', src: 'audio/foret-4c1d.mp3', kind: 'ambiance', volume: 0.8 }],
      cues: [{ pageIndex: 2, ambiance: 's1', silence: false, effect: null }],
      crossfadeMs: 2000,
      duckRatio: 0.6,
      effectQueueMax: 3,
      pageTurnSound: false,
      defaultVolume: 0.6,
    };
    expect(BookManifestSchema.safeParse({ ...manifest(), sound }).success).toBe(true);
    requiredFields(BookManifestSchema.shape.sound.unwrap(), sound);
  });
  it.each([
    [{ manifestVersion: 3 }],
    [{ lang: 'es' }],
    [{ sheets: 0 }],
    [{ build: { hash: 'x', extensionVersion: 'latest', date: '2026-12-13T10:00:00Z' } }],
    [{ textures: { ...manifest().textures, spine: { full: '', low: 'x', w: 1, h: 1 } } }],
    [{ sound: undefined }],
  ])('refuses %j', patch => expect(BookManifestSchema.safeParse({ ...manifest(), ...patch }).success).toBe(false));
});

describe('backgroundOfKind', () => {
  it('keeps what means the same from one kind to another', () => {
    const starry = { kind: 'starry', density: 0.8, intensity: 'normal' } as const;
    expect(backgroundOfKind('snow', starry)).toEqual({ kind: 'snow', density: 0.8, intensity: 'normal' });
    expect(backgroundOfKind('solid', starry)).toEqual({ kind: 'solid', color: STAGE_SWATCHES[0], intensity: 'normal' });
    const solid = { kind: 'solid', color: '#112233', intensity: 'subtle' } as const;
    expect(backgroundOfKind('starry', solid)).toEqual({ kind: 'starry', density: 0.5, intensity: 'subtle' });
    expect(backgroundOfKind('solid', solid)).toBe(solid);
  });
});
