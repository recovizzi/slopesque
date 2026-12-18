// A manifest sent for publication (T-192, T-193): its version within what the server's reader reads (newer: « Le
// serveur n'est pas encore à jour… », older: « Mets l'extension à jour. »), brought up to date (a version 1 is a hard
// bound book's), then the schema of packages/book (types, lengths, languages, colours; the three bindings), its
// coherence (a soft book has no board; a hard or perfect bound book has a spine, a stapled one none), and every file
// named by its fingerprint (SHA-256) — the server writes the addresses (`f/<sha256>.webp|mp3`) itself. Refused whole,
// with the first reason, before any file is asked for.
import {
  bookBuildHash,
  BookManifestSchema,
  manifestFiles,
  manifestIssues,
  mapManifestFiles,
  upgradeManifest,
  type BookManifest,
  type ManifestFileKind,
} from '@slopesque/book';
import { BOOK_ERRORS, BOOK_UPLOAD } from '@slopesque/shared';

export type ManifestRead =
  { ok: true; manifest: BookManifest; files: Map<string, ManifestFileKind> } | { ok: false; error: string };

const SHA256 = /^[0-9a-f]{64}$/;
const invalid = (why: string): ManifestRead => ({ ok: false, error: `Manifeste invalide (${why}).` });

/** The manifest of an upload, read and checked for a reader that reads the versions `min` to `max`. */
export function readManifest(body: Buffer, versions: { min: number; max: number }): ManifestRead {
  let raw: unknown;
  try {
    raw = JSON.parse(body.toString('utf8'));
  } catch {
    return invalid('JSON illisible');
  }
  const version = (raw as { manifestVersion?: unknown } | null)?.manifestVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return invalid('manifestVersion manquant');
  if (version > versions.max) return { ok: false, error: BOOK_ERRORS.tooNew };
  if (version < versions.min) return { ok: false, error: BOOK_ERRORS.tooOld };
  const r = BookManifestSchema.safeParse(upgradeManifest(raw));
  if (!r.success) {
    const issue = r.error.issues[0]!;
    return invalid(`${issue.path.join('.') || 'manifeste'} : ${issue.message}`);
  }
  const files = new Map<string, ManifestFileKind>();
  for (const f of manifestFiles(r.data)) {
    if (!SHA256.test(f.ref)) return invalid(`${f.where} : une empreinte SHA-256 attendue`);
    if (files.get(f.ref) && files.get(f.ref) !== f.kind) return invalid(`${f.where} : une texture et un son à la fois`);
    files.set(f.ref, f.kind);
  }
  if (files.size > BOOK_UPLOAD.maxFiles) return invalid(`plus de ${BOOK_UPLOAD.maxFiles} fichiers`);
  const issue = manifestIssues(r.data)[0];
  if (issue) return invalid(issue);
  return { ok: true, manifest: r.data, files };
}

/** The manifest as served: each file at its address (`address(sha256, kind)`), the build hash for the server's reader. */
export async function servedManifest(
  m: BookManifest,
  address: (sha: string, kind: ManifestFileKind) => string,
  readerHash: string,
) {
  const mapped = mapManifestFiles(m, address);
  const hash = await bookBuildHash(mapped, readerHash);
  return { manifest: { ...mapped, build: { ...mapped.build, hash } }, hash };
}
