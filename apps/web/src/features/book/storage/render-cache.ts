// The book's render cache on the device (openspec add-book-app design.md § 7, spec T-150): `render-cache/` in its
// folder, one picture per rendered thing and target — a page, the spine, an endpaper —, named `<what>.<target>.<key>`
// with the extension of its type; a new picture of the same thing and target replaces the older one. It is derived:
// never in a `.mph`, a version or a copy, swept when its page is gone, and rendered again when it is missing.
import type { Book } from '@slopesque/book';
import type { BookFiles } from './files';
import type { BookGate, Held } from './lock';
import type { RenderRef, RenderShelf } from './store';

export const RENDER_DIR = 'render-cache';

/** What can be cached: a page (its id), the spine, an endpaper. */
const WHAT = /^[0-9A-Za-z-]{1,64}$/;
const TARGET = /^[a-z-]{1,24}$/;
const KEY = /^[0-9a-f]{64}$/;
const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
const TYPE: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

/** A cached picture's file name; null when its parts cannot name one. */
export function renderName(what: string, target: string, key: string, type: string): string | null {
  const ext = EXT[type];
  return WHAT.test(what) && TARGET.test(target) && KEY.test(key) && ext ? `${what}.${target}.${key}.${ext}` : null;
}

/** A file name's parts; null when it is no cached picture. */
export function readRenderName(name: string): { what: string; target: string; key: string; type: string } | null {
  const [what, target, key, ext, ...rest] = name.split('.');
  if (rest.length || !what || !target || !key || !ext || !TYPE[ext]) return null;
  return renderName(what, target, key, TYPE[ext]) === name ? { what, target, key, type: TYPE[ext] } : null;
}

const dir = (files: BookFiles, id: string) => files.path(id, RENDER_DIR);

/** The picture cached for `what` and `target` with this key and type; null when there is none. */
export async function readRender(files: BookFiles, id: string, r: RenderRef) {
  const name = renderName(r.what, r.target, r.key, r.type);
  const blob = name ? await files.tree.read(`${dir(files, id)}/${name}`) : null;
  return blob && (blob.type === r.type ? blob : new Blob([blob], { type: r.type }));
}

/** The picture kept, the older ones of the same thing and target removed; the change in bytes. */
export async function writeRender(files: BookFiles, id: string, r: RenderRef, blob: Blob) {
  const name = renderName(r.what, r.target, r.key, blob.type);
  if (!name) return 0;
  let bytes = await files.tree.write(`${dir(files, id)}/${name}`, blob);
  for (const n of (await files.tree.list(dir(files, id))).files) {
    const was = readRenderName(n);
    if (n !== name && was?.what === r.what && was.target === r.target)
      bytes -= await files.tree.remove(`${dir(files, id)}/${n}`);
  }
  return bytes;
}

/** The render cache of the books of a store: read anywhere, written only where the book is open with its lock (a
 *  second panel never writes a book the first has open), its weight counted with the book's. */
export class TreeRenders implements RenderShelf {
  constructor(
    private readonly files: BookFiles,
    private readonly held: ReadonlyMap<string, Held>,
    private readonly gate: Pick<BookGate, 'serial'>,
  ) {}

  read(id: string, r: RenderRef) {
    return readRender(this.files, id, r);
  }

  write(id: string, r: RenderRef, blob: Blob) {
    const h = this.held.get(id);
    if (!h?.release) return Promise.resolve(false);
    return this.gate.serial(id, async () => {
      h.bytes += await writeRender(this.files, id, r, blob);
      return true;
    });
  }
}

/** The cached pictures of pages the book no longer has (and every file that is no cached picture) removed; the bytes
 *  freed. */
export async function sweepRenders(files: BookFiles, id: string, book: Book): Promise<number> {
  const kept = new Set<string>(['spine', 'endpaper', ...book.pages.map(p => p.id)]);
  let freed = 0;
  for (const n of (await files.tree.list(dir(files, id))).files)
    if (!kept.has(readRenderName(n)?.what ?? '')) freed += await files.tree.remove(`${dir(files, id)}/${n}`);
  return freed;
}
