// The files nothing uses any more, deleted when a book opens (openspec add-book-app, book-storage « Images gardées une
// fois »; spec T-132): an asset no page, no skeleton and no version names (the ones put since the book opened are
// kept: their page may not be saved yet), a thumbnail of an older content, a version's page file no version reads, a
// cached picture of a page the book no longer has.
// A page or a version that does not read back stops it: nothing is deleted on a guess.
import {
  bookAssets,
  loadBook,
  loadPage,
  pageAssets,
  pagePath,
  PAGES_DIR,
  thumbPath,
  THUMBS_DIR,
  type Book,
} from '@slopesque/book';
import type { BookFiles } from './files';
import { sweepRenders } from './render-cache';
import { readVersions, usedVersionPages, VERSIONS_DIR } from './versions';

/** The assets the book and its versions use; null when one of their files does not read back. */
async function usedAssets(files: BookFiles, id: string, book: Book): Promise<Set<string> | null> {
  const used = bookAssets(book);
  const take = (ids: Iterable<string>) => {
    for (const a of ids) used.add(a);
  };
  const page = async (path: string, skeleton: Book) => {
    const r = loadPage(await files.json(files.path(id, path)), skeleton);
    if (!r.ok) return false;
    take(pageAssets(r.value));
    return true;
  };
  for (const ref of book.pages) if (!(await page(pagePath(ref.id), book))) return null;
  const seen = new Set<string>();
  for (const v of await readVersions(files, id)) {
    const skeleton = loadBook(await files.json(files.path(id, `${VERSIONS_DIR}/${v.id}/book.json`)));
    if (!skeleton.ok) return null;
    take(bookAssets(skeleton.value));
    for (const [pageId, at] of Object.entries(v.pages)) {
      const key = `${at.in}/${pageId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!(await page(`${VERSIONS_DIR}/${at.in}/${pagePath(pageId)}`, skeleton.value))) return null;
    }
  }
  return used;
}

/** The unused files of the book deleted; the bytes freed. `fresh`: assets put since it opened, kept. */
export async function sweepBook(files: BookFiles, id: string, book: Book, fresh: ReadonlySet<string>): Promise<number> {
  const tree = files.tree;
  const used = await usedAssets(files, id, book);
  if (!used) return 0;
  let freed = 0;
  for (const [assetId, name] of await files.assets(id))
    if (!used.has(assetId) && !fresh.has(assetId)) freed += await tree.remove(files.path(id, `assets/${name}`));
  const thumbs = new Set(book.pages.map(p => thumbPath(p.id, p.thumbHash)));
  for (const n of (await tree.list(files.path(id, THUMBS_DIR))).files)
    if (!thumbs.has(`${THUMBS_DIR}/${n}`)) freed += await tree.remove(files.path(id, `${THUMBS_DIR}/${n}`));
  freed += await sweepRenders(files, id, book);
  const versions = await readVersions(files, id);
  const pages = usedVersionPages(versions),
    live = new Set(versions.map(v => v.id));
  for (const d of (await tree.list(files.path(id, VERSIONS_DIR))).dirs) {
    const dir = `${VERSIONS_DIR}/${d}/${PAGES_DIR}`;
    let left = 0;
    for (const n of (await tree.list(files.path(id, dir))).files)
      if (pages.has(`${d}/${n.replace(/\.json$/, '')}`)) left++;
      else freed += await tree.remove(files.path(id, `${dir}/${n}`));
    if (!live.has(d) && !left) await tree.removeDir(files.path(id, `${VERSIONS_DIR}/${d}`));
  }
  return freed;
}
