// What a manifest holds besides its schema (T-193): its files (each texture and sound, where it is referenced) and
// its coherence — its pages two a sheet and the covers (what the reader checks too), a board for a hard cover only, a
// spine for a hard cover and a perfect bound one and none for a stapled one, indices within the pages, cues naming
// sounds of their kind (the page turn's sound, a sound of the manifest: its schema). The server refuses a manifest with
// an issue; the panel checks its own before sending anything.
import { hasSpine, isSoft } from './geometry.js';
import type { BookManifest, TextureRef } from './schema/manifest.js';

/** What the books host's home book weighs at most, its manifest and files together: the server refuses more at start, its generator writes no more. */
export const HOME_BOOK_MAX_BYTES = 2 * 1024 * 1024;

export type ManifestFileKind = 'texture' | 'audio';
/** A file the manifest references: its reference as written, its kind, and where (a path in the manifest). */
export interface ManifestFile {
  ref: string;
  kind: ManifestFileKind;
  where: string;
}

const textureFiles = (t: TextureRef, where: string): ManifestFile[] => [
  { ref: t.full, kind: 'texture', where: `${where}.full` },
  { ref: t.low, kind: 'texture', where: `${where}.low` },
];

/** Every file reference of the manifest, in its order (a file referenced twice is listed twice). */
export function manifestFiles(m: BookManifest): ManifestFile[] {
  return [
    ...m.textures.pages.flatMap((t, i) => textureFiles(t, `textures.pages.${i}`)),
    ...(m.textures.spine ? textureFiles(m.textures.spine, 'textures.spine') : []),
    ...m.textures.endpapers.flatMap((t, i) => textureFiles(t, `textures.endpapers.${i}`)),
    ...(m.sound?.sounds ?? []).map((s, i) => ({ ref: s.src, kind: 'audio' as const, where: `sound.sounds.${i}.src` })),
  ];
}

/** The manifest with each file reference replaced (`to(ref, kind)`): a fingerprint becomes a published address. */
export function mapManifestFiles(m: BookManifest, to: (ref: string, kind: ManifestFileKind) => string): BookManifest {
  const texture = (t: TextureRef): TextureRef => ({ ...t, full: to(t.full, 'texture'), low: to(t.low, 'texture') });
  return {
    ...m,
    textures: {
      pages: m.textures.pages.map(texture),
      spine: m.textures.spine && texture(m.textures.spine),
      endpapers: m.textures.endpapers.map(texture),
    },
    sound: m.sound && { ...m.sound, sounds: m.sound.sounds.map(s => ({ ...s, src: to(s.src, 'audio') })) },
  };
}

/** What does not hold together (empty: nothing), one line each, the path first. */
export function manifestIssues(m: BookManifest): string[] {
  const issues: string[] = [];
  const pages = m.textures.pages.length;
  if (pages < 2) issues.push('textures.pages : au moins la couverture et la quatrième de couverture');
  else if ((pages - 2) % 2) issues.push('textures.pages : un nombre pair de pages intérieures');
  else if (pages !== 2 * m.sheets + 2) issues.push(`textures.pages : ${pages} pages pour ${m.sheets} feuillets`);
  const spine = hasSpine(m.binding),
    soft = isSoft(m.binding);
  if (!spine && m.textures.spine) issues.push('textures.spine : un livre agrafé n’a pas de dos');
  if (spine && !m.textures.spine) issues.push('textures.spine : manquant pour un livre avec un dos');
  if (soft && m.cover) issues.push('cover : une couverture souple n’a pas de carton');
  if (!soft && !m.cover) issues.push('cover : manquant pour un livre relié');
  m.text.forEach((t, i) => {
    if (t.pageIndex >= pages) issues.push(`text.${i}.pageIndex : aucune page ${t.pageIndex}`);
  });
  if (!m.sound) return issues;
  const kinds = new Map<string, string>();
  m.sound.sounds.forEach((s, i) => {
    if (kinds.has(s.id)) issues.push(`sound.sounds.${i}.id : « ${s.id} » deux fois`);
    else kinds.set(s.id, s.kind);
  });
  const cued = new Set<number>();
  m.sound.cues.forEach((c, i) => {
    const at = `sound.cues.${i}`;
    if (c.pageIndex >= pages) issues.push(`${at}.pageIndex : aucune page ${c.pageIndex}`);
    if (cued.has(c.pageIndex)) issues.push(`${at}.pageIndex : la page ${c.pageIndex} a déjà son repère`);
    cued.add(c.pageIndex);
    if (c.silence && c.ambiance !== null) issues.push(`${at} : un silence et une ambiance ensemble`);
    if (c.ambiance !== null && kinds.get(c.ambiance) !== 'ambiance')
      issues.push(`${at}.ambiance : aucune ambiance « ${c.ambiance} »`);
    if (c.effect !== null && kinds.get(c.effect) !== 'effect')
      issues.push(`${at}.effect : aucun bruitage « ${c.effect} »`);
  });
  return issues;
}
