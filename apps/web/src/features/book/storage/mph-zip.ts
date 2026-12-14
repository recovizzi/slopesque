// A book's project in a `.mph` file and back (openspec add-book-app, book-storage « Le projet en un fichier .mph »):
// a zip (fflate) of `mph.json`, `book.json`, the pages, the assets the book uses and its thumbnails — never its
// versions. The JSON is deflated, the assets stored as they are (WebP, MP3: already compressed). Read back, every file
// is checked (packages/book `readMph`, each asset against its fingerprint) before anything is written: a refused
// project creates nothing, a failure while writing removes what was written.
import {
  ASSETS_DIR,
  assetName,
  BOOK_FILE,
  MPH_INFO,
  MPH_VERSION,
  loadPage,
  pagePath,
  projectMeta,
  readMph,
  referencedAssets,
  thumbName,
  thumbPath,
  THUMBS_DIR,
  typeOf,
  type Book,
  type Page,
  type ProjectMeta,
  type Ulid,
} from '@slopesque/book';
import { unzipSync, Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { EXT_VERSION } from '../../../app/version';
import { BROKEN, jsonBlob, type BookFiles } from './files';
import { sha256 } from './hash';
import { MPH_ERRORS, StorageError } from './store';

export const MPH_TYPE = 'application/x-mph+zip';

/** A zip made file by file: `add(name, bytes, deflate)`, then `end()` gives the file. */
function zipper() {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let failure: Error | null = null;
  const zip = new Zip((err, data) => {
    if (err) failure = err;
    else chunks.push(new Uint8Array(data));
  });
  return {
    add(name: string, bytes: Uint8Array, deflate: boolean) {
      const f = deflate ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
      zip.add(f);
      f.push(bytes, true);
    },
    end(): Blob {
      zip.end();
      if (failure) throw failure;
      return new Blob(chunks, { type: MPH_TYPE });
    },
  };
}

const decoder = new TextDecoder();
function json(bytes: Uint8Array | undefined): unknown {
  if (!bytes) return undefined;
  try {
    return JSON.parse(decoder.decode(bytes)) as unknown;
  } catch {
    return BROKEN;
  }
}

const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
const text = (x: unknown) => new TextEncoder().encode(JSON.stringify(x));

/** The book's project as a `.mph` (its pages as stored), and its file's name. */
export async function exportMph(files: BookFiles, id: string, book: Book): Promise<{ blob: Blob; name: string }> {
  const tree = files.tree,
    z = zipper();
  z.add(MPH_INFO, text({ mphVersion: MPH_VERSION, extensionVersion: EXT_VERSION }), true);
  const pages: Page[] = [];
  for (const ref of book.pages) {
    const blob = await tree.read(files.path(id, pagePath(ref.id)));
    const bytes = blob ? await bytesOf(blob) : null;
    const page = bytes ? loadPage(json(bytes), book) : null;
    if (!bytes || !page?.ok) throw new StorageError('broken', `La page « ${ref.name} » ne se lit pas.`);
    z.add(pagePath(ref.id), bytes, true);
    pages.push(page.value);
  }
  const used = referencedAssets(book, pages);
  for (const [assetId, name] of await files.assets(id)) {
    const blob = used.has(assetId) ? await tree.read(files.path(id, `${ASSETS_DIR}/${name}`)) : null;
    if (blob) z.add(`${ASSETS_DIR}/${name}`, await bytesOf(blob), false);
  }
  for (const ref of book.pages) {
    const path = thumbPath(ref.id, ref.thumbHash);
    const blob = await tree.read(files.path(id, path));
    if (blob) z.add(path, await bytesOf(blob), false);
  }
  z.add(BOOK_FILE, text(book), true);
  return { blob: z.end(), name: `${book.slug}.mph` };
}

/** The files of a zip, by path (null: no zip). */
function unzip(bytes: Uint8Array): Map<string, Uint8Array> | null {
  try {
    return new Map(Object.entries(unzipSync(bytes)));
  } catch {
    return null;
  }
}

/** A `.mph` read into a new book `id`, written, its summary returned (the caller puts it in the index). */
export async function importMph(files: BookFiles, file: Blob, id: Ulid, now: Date): Promise<ProjectMeta> {
  const entries = unzip(await bytesOf(file));
  if (!entries) throw new StorageError('mph', MPH_ERRORS['not-zip']);
  const assets = new Map<string, { name: string; bytes: Uint8Array }>();
  for (const [path, bytes] of entries) {
    const a = path.startsWith(`${ASSETS_DIR}/`) ? assetName(path.slice(ASSETS_DIR.length + 1)) : null;
    if (a && (await sha256(new Uint8Array(bytes))) === a.id) assets.set(a.id, { name: path, bytes });
  }
  const read = readMph(
    {
      info: json(entries.get(MPH_INFO)),
      book: json(entries.get(BOOK_FILE)),
      page: pageId => json(entries.get(pagePath(pageId))),
      assets: new Set(assets.keys()),
    },
    { id, now },
  );
  if (!read.ok) throw new StorageError('mph', MPH_ERRORS[read.reason]);
  const { book, pages } = read;
  const tree = files.tree;
  try {
    for (const assetId of read.assets) {
      const a = assets.get(assetId);
      const ext = a ? (assetName(a.name.slice(ASSETS_DIR.length + 1))?.extension ?? 'bin') : 'bin';
      if (a) await tree.write(files.path(id, a.name), new Blob([new Uint8Array(a.bytes)], { type: typeOf(ext) }));
    }
    const thumbs = new Set(book.pages.map(p => thumbPath(p.id, p.thumbHash)));
    for (const [path, bytes] of entries)
      if (thumbs.has(path) && thumbName(path.slice(THUMBS_DIR.length + 1)))
        await tree.write(files.path(id, path), new Blob([new Uint8Array(bytes)], { type: 'image/webp' }));
    for (const p of pages) await tree.write(files.path(id, pagePath(p.id)), jsonBlob(p));
    await tree.write(files.path(id, BOOK_FILE), jsonBlob(book));
    return projectMeta(book, {
      bytes: await tree.size(files.path(id)),
      thumb: await files.coverThumb(id, book),
      now: now.getTime(),
    });
  } catch (e) {
    await tree.removeDir(files.path(id)).catch(() => {});
    throw e;
  }
}
