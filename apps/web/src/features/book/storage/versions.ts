// The versions of a book (openspec add-book-app, book-app « Enregistrement et versions »; spec T-134, F-124):
// `versions/<id>/version.json` (its name, origin, date, and for each page the fingerprint of its file and the version
// whose folder holds it), `versions/<id>/book.json` (the skeleton then), `versions/<id>/cover.webp` (the cover's
// thumbnail then) and `versions/<id>/pages/<pageId>.json` — only the pages changed since the version before: an
// unchanged page is the earlier version's file, never copied. The assets stay the book's (by fingerprint), shared.
import {
  BOOK_FILE,
  loadBook,
  loadPage,
  newUlid,
  pagePath,
  PAGES_DIR,
  VersionRecordSchema,
  type Book,
  type VersionRecord as Version,
} from '@slopesque/book';
import { jsonBlob, type BookFiles } from './files';
import { sha256Hex as sha256 } from '../../../lib/blob-id';
import { StorageError, type ReadPage, type VersionBook, type VersionInfo, type VersionOrigin } from './store';

export const VERSIONS_DIR = 'versions';
const VERSION_FILE = 'version.json';
const COVER = 'cover.webp';

const dirOf = (versionId: string) => `${VERSIONS_DIR}/${versionId}`;
const info = ({ id, name, origin, at }: Version): VersionInfo => ({ id, name, origin, at });

/** Every version that reads back, the newest first. */
export async function readVersions(files: BookFiles, id: string): Promise<Version[]> {
  const out: Version[] = [];
  for (const d of (await files.tree.list(files.path(id, VERSIONS_DIR))).dirs) {
    const v = VersionRecordSchema.safeParse(await files.json(files.path(id, `${dirOf(d)}/${VERSION_FILE}`)));
    if (v.success && v.data.id === d) out.push(v.data);
  }
  return out.sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}

export const versionsOf = async (files: BookFiles, id: string) => (await readVersions(files, id)).map(info);

/** The book now kept as a version; the version and the bytes it took. */
export async function saveVersion(
  files: BookFiles,
  id: string,
  v: { name: string; origin: VersionOrigin; at: string },
): Promise<{ version: VersionInfo; bytes: number }> {
  const tree = files.tree;
  const [last] = await readVersions(files, id);
  const book = await tree.read(files.path(id, BOOK_FILE));
  const skeleton = loadBook(await files.json(files.path(id, BOOK_FILE)));
  if (!book || !skeleton.ok) throw new StorageError('broken');
  const versionId = newUlid(Date.parse(v.at));
  const here = dirOf(versionId);
  let bytes = 0;
  const pages: Version['pages'] = {};
  for (const ref of skeleton.value.pages) {
    const blob = await tree.read(files.path(id, pagePath(ref.id)));
    if (!blob) throw new StorageError('broken', `La page « ${ref.name} » ne se lit pas.`);
    const hash = await sha256(blob);
    const before = last?.pages[ref.id];
    if (before?.hash === hash) pages[ref.id] = before;
    else {
      bytes += await tree.write(files.path(id, `${here}/${pagePath(ref.id)}`), blob);
      pages[ref.id] = { hash, in: versionId };
    }
  }
  bytes += await tree.write(files.path(id, `${here}/${BOOK_FILE}`), book);
  const cover = await files.coverThumb(id, skeleton.value);
  if (cover) bytes += await tree.write(files.path(id, `${here}/${COVER}`), cover);
  const version: Version = { id: versionId, name: v.name, origin: v.origin, at: v.at, pages };
  bytes += await tree.write(files.path(id, `${here}/${VERSION_FILE}`), jsonBlob(version));
  return { version: info(version), bytes };
}

/** The cover's thumbnail as the version kept it. */
export const versionCover = (files: BookFiles, id: string, versionId: string) =>
  files.tree.read(files.path(id, `${dirOf(versionId)}/${COVER}`));

/** A version as it was, to be read without restoring it: its skeleton (the book's own id), each page from the version
 *  whose folder holds it. */
export async function readVersion(files: BookFiles, id: string, versionId: string): Promise<VersionBook> {
  const v = (await readVersions(files, id)).find(x => x.id === versionId);
  const loaded = v ? loadBook(await files.json(files.path(id, `${dirOf(v.id)}/${BOOK_FILE}`))) : null;
  if (!v || !loaded?.ok) throw new StorageError('gone', 'Cette version n’existe plus.');
  const book: Book = { ...loaded.value, id };
  const readPage = async (pageId: string): Promise<ReadPage> => {
    const at = v.pages[pageId];
    const raw = at ? await files.json(files.path(id, `${dirOf(at.in)}/${pagePath(pageId)}`)) : undefined;
    if (raw === undefined) return { ok: false, issues: [`${versionId}/${pagePath(pageId)}: missing`] };
    const r = loadPage(raw, book);
    return r.ok ? { ok: true, page: r.value } : r;
  };
  return { book, readPage };
}

/** The book made again as the version was: the state before kept first as a version (« Avant … »), each page that
 *  differs written, the pages the version has not removed, its skeleton written last — with the book's own id,
 *  online copy and backup (they are no content). */
export async function restoreVersion(
  files: BookFiles,
  id: string,
  versionId: string,
  current: Book,
  now: Date,
): Promise<Book> {
  const tree = files.tree;
  const v = (await readVersions(files, id)).find(x => x.id === versionId);
  const loaded = v ? loadBook(await files.json(files.path(id, `${dirOf(v.id)}/${BOOK_FILE}`))) : null;
  if (!v || !loaded?.ok) throw new StorageError('gone', 'Cette version n’existe plus.');
  await saveVersion(files, id, {
    name: `Avant « ${v.name || 'la version'} »`,
    origin: 'restore',
    at: now.toISOString(),
  });
  for (const ref of loaded.value.pages) {
    const at = v.pages[ref.id];
    const blob = at ? await tree.read(files.path(id, `${dirOf(at.in)}/${pagePath(ref.id)}`)) : null;
    if (!blob) throw new StorageError('broken', `La page « ${ref.name} » de cette version manque.`);
    const now_ = await tree.read(files.path(id, pagePath(ref.id)));
    if (!now_ || (await sha256(now_)) !== at.hash) await tree.write(files.path(id, pagePath(ref.id)), blob);
  }
  const kept = new Set(loaded.value.pages.map(p => p.id));
  for (const p of await files.pageIds(id)) if (!kept.has(p)) await tree.remove(files.path(id, pagePath(p)));
  const book: Book = {
    ...loaded.value,
    id: current.id,
    publish: current.publish,
    backup: current.backup,
    updatedAt: now.toISOString(),
  };
  await files.writeJson(id, BOOK_FILE, book);
  return book;
}

/** The version deleted; the page files it held that a later version still uses stay. */
export async function removeVersion(files: BookFiles, id: string, versionId: string): Promise<void> {
  const tree = files.tree;
  const others = (await readVersions(files, id)).filter(v => v.id !== versionId);
  const used = new Set(
    others.flatMap(v => Object.entries(v.pages).flatMap(([p, at]) => (at.in === versionId ? [p] : []))),
  );
  const here = dirOf(versionId);
  if (!used.size) return tree.removeDir(files.path(id, here));
  for (const n of [VERSION_FILE, BOOK_FILE, COVER]) await tree.remove(files.path(id, `${here}/${n}`));
  for (const n of (await tree.list(files.path(id, `${here}/${PAGES_DIR}`))).files)
    if (!used.has(n.replace(/\.json$/, ''))) await tree.remove(files.path(id, `${here}/${PAGES_DIR}/${n}`));
}

/** The page files of the versions, as `<versionId>/<pageId>`, that some version uses. */
export function usedVersionPages(versions: readonly Version[]): Set<string> {
  return new Set(versions.flatMap(v => Object.entries(v.pages).map(([p, at]) => `${at.in}/${p}`)));
}
