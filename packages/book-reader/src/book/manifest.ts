// A book's manifest read by the engine (spec « Lecture du manifeste », T-172, T-192, T-193), without zod: the server
// checked it with `BookManifestSchema`; the reader checks what it uses and refuses a version out of its range. The
// textures are `data:` URIs (the single file) or paths (the site archive, the published book), told apart by
// themselves. Order of `textures.pages`: the front cover's surface, the interior pages 1…2n, the back cover's.
// `endpapers`: none (plain paper), one (both), or the front one then the back one (a soft cover's insides). Version 2
// says the binding; a soft cover's has no board (`cover`: null), a stapled one no spine either (null), a perfect bound
// one its flat spine. Only the current form is read: nothing upgraded, no default put in place of what lacks.
import type { Binding, BookManifest, TextureRef } from '@slopesque/book';
import { COVER_GEOMETRY } from '@slopesque/book/geometry';
import type { ManifestSound } from '@slopesque/book/sound';
import type { Level, TextureKey } from '../textures/keys.js';
import { DEFAULT_PRESET } from '../preset.js';
import { HARDCOVER, lowSize } from '@slopesque/book/reader-rules';
import type { BookSource, EngineBook, Picture } from './source.js';

/** The manifest versions this reader reads, in their current form. */
export const MANIFEST_VERSIONS = { min: 2, max: 2 } as const;

export class ManifestError extends Error {}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Bytes of a `data:` URI, as a Blob of its type (base64 → bytes → Blob: no `fetch`, fine in `file://`). */
export function dataUriBlob(uri: string): Blob {
  const comma = uri.indexOf(',');
  if (!uri.startsWith('data:') || comma < 0) throw new ManifestError('Adresse data: illisible');
  const head = uri.slice(5, comma);
  const type = head.split(';')[0] || 'application/octet-stream';
  const body = uri.slice(comma + 1);
  if (!head.endsWith(';base64')) return new Blob([decodeURIComponent(body)], { type });
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Where a texture lives: in the file itself (`data:`) or next to the manifest. */
export function textureMode(ref: string): 'inline' | 'path' {
  return ref.startsWith('data:') ? 'inline' : 'path';
}

/** The keys of a manifest's textures. */
function refOf(m: BookManifest, key: TextureKey): TextureRef | null {
  const t = m.textures;
  if (key === 'spine') return t.spine ?? null;
  if (key === 'endpaper-front') return t.endpapers[0] ?? null;
  if (key === 'endpaper-back') return t.endpapers[1] ?? t.endpapers[0] ?? null;
  return t.pages[Number(key.slice(1))] ?? null;
}

/** The source of a manifest's pictures; `base`: the address the paths are relative to. */
export function manifestSource(
  m: BookManifest,
  base: string | null,
  load: (url: string) => Promise<Blob> = fetchBlob,
): BookSource {
  return {
    size(key: TextureKey, level: Level) {
      const r = refOf(m, key);
      if (!r) return null;
      return level === 'full' ? { w: r.w, h: r.h } : lowSize({ w: r.w, h: r.h });
    },
    async load(key: TextureKey, level: Level): Promise<Picture | null> {
      const r = refOf(m, key);
      if (!r) return null;
      const ref = level === 'full' ? r.full : r.low;
      if (textureMode(ref) === 'inline') return dataUriBlob(ref);
      return load(base ? new URL(ref, base).href : ref);
    },
  };
}

async function fetchBlob(url: string): Promise<Blob> {
  const r = await fetch(url);
  if (!r.ok) throw new ManifestError(`Texture introuvable : ${url}`);
  return r.blob();
}

/** A sound's bytes: in the file itself (`data:`) or next to the manifest. */
export async function soundBytes(src: string, base: string | null): Promise<ArrayBuffer> {
  if (textureMode(src) === 'inline') return dataUriBlob(src).arrayBuffer();
  const r = await fetch(base ? new URL(src, base).href : src);
  if (!r.ok) throw new ManifestError(`Son introuvable : ${src}`);
  return r.arrayBuffer();
}

/** The manifest's sounds as far as the reader uses them; a part it can't read leaves the book silent. */
function soundOf(v: unknown): ManifestSound | null {
  if (!isObject(v) || !Array.isArray(v.sounds) || !Array.isArray(v.cues)) return null;
  const numbers = ['crossfadeMs', 'duckRatio', 'effectQueueMax', 'defaultVolume'] as const;
  if (numbers.some(k => typeof v[k] !== 'number') || typeof v.pageTurnSound !== 'boolean') return null;
  const sounds = v.sounds.every(s => isObject(s) && typeof s.id === 'string' && typeof s.src === 'string');
  const cues = v.cues.every(c => isObject(c) && typeof c.pageIndex === 'number');
  const turn = v.pageTurnSoundId === null || typeof v.pageTurnSoundId === 'string';
  return sounds && cues && turn ? (v as ManifestSound) : null;
}

/** The binding a manifest says (a hard cover; a stapled or perfect bound soft one and its finish). */
function bindingOf(v: unknown): Binding {
  if (isObject(v) && v.kind === 'hardcover') return HARDCOVER;
  if (isObject(v) && (v.finish === 'print' || v.finish === 'paper')) {
    if (v.kind === 'stapled') return { kind: 'stapled', finish: v.finish };
    if (v.kind === 'perfectBound') return { kind: 'perfectBound', finish: v.finish };
  }
  throw new ManifestError('Manifeste incomplet : binding');
}

/** The first place where `v` lacks a value of `model` or holds one of another kind (a number, a list…), its path;
 *  null when none: a manifest's preset has every value the engine reads (no default put in its place). */
function shapeGap(v: unknown, model: unknown, path: string): string | null {
  if (Array.isArray(model)) return Array.isArray(v) ? null : path;
  if (!isObject(model)) return typeof v === typeof model ? null : path;
  if (!isObject(v)) return path;
  for (const [k, m] of Object.entries(model)) {
    const gap = shapeGap(v[k], m, `${path}.${k}`);
    if (gap) return gap;
  }
  return null;
}

function check(m: Record<string, unknown>): asserts m is Record<string, unknown> & BookManifest {
  const fail = (what: string) => {
    throw new ManifestError(`Manifeste incomplet : ${what}`);
  };
  if (typeof m.title !== 'string') fail('title');
  if (typeof m.author !== 'string') fail('author');
  if (m.lang !== 'fr' && m.lang !== 'en') fail('lang');
  const format = m.format;
  if (!isObject(format) || !isObject(format.trimMm)) fail('format');
  if (!isObject(m.binding)) fail('binding');
  if (m.cover !== null && !isObject(m.cover)) fail('cover');
  if (typeof m.sheets !== 'number' || m.sheets < 1) fail('sheets');
  const t = m.textures;
  if (
    !isObject(t) ||
    !Array.isArray(t.pages) ||
    (t.spine !== null && !isObject(t.spine)) ||
    !Array.isArray(t.endpapers)
  )
    fail('textures');
  else if (t.pages.length !== 2 * (m.sheets as number) + 2) fail('textures.pages');
  if (!Array.isArray(m.text)) fail('text');
  if (!isObject(m.presentation)) fail('presentation');
  const gap = shapeGap(m.preset, DEFAULT_PRESET, 'preset');
  if (gap) fail(gap);
}

/** A manifest (parsed JSON) read into the engine's book. */
export function readManifest(m: unknown, base: string | null, load?: (url: string) => Promise<Blob>): EngineBook {
  if (!isObject(m)) throw new ManifestError('Manifeste illisible');
  const v = m.manifestVersion;
  if (typeof v !== 'number' || v < MANIFEST_VERSIONS.min || v > MANIFEST_VERSIONS.max)
    throw new ManifestError(`Version de manifeste non lue : ${String(v)}`);
  check(m);
  return {
    title: m.title,
    author: m.author,
    lang: m.lang,
    trimMm: m.format.trimMm,
    binding: bindingOf(m.binding),
    cover: m.cover ?? COVER_GEOMETRY,
    sheets: m.sheets,
    text: m.text,
    presentation: m.presentation,
    preset: m.preset,
    source: manifestSource(m, base, load),
    sound: soundOf(m.sound),
  };
}
