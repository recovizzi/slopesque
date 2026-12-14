// A book opened by the lab from a file (F-105): an exported book (the single `.html` file: its manifest is in the
// page), a manifest (`.json`), or a project `.mph` — imported into books kept in memory, its pages rendered by the
// render pipeline as the preview renders them. And the drawn book of the fixtures, through the same pipeline: the
// lab's look at real pages.
import type { BookShape, BookWithPages } from '@slopesque/book';
import * as reader from '@slopesque/book-reader';
import type { EngineBook } from '@slopesque/book-reader';
import { engineBook } from '../preview/source';
import { BookRenders, PRIORITY } from '../render';
import { MemoryBooks, type BookStore } from '../storage';

const MANIFEST = /<script[^>]*id="mph-manifest"[^>]*>([\s\S]*?)<\/script>/;

export type Opened = { ok: true; book: EngineBook } | { ok: false; why: string };

let books: BookStore | null = null;
let shown: BookRenders | null = null;

const labBooks = () => (books ??= MemoryBooks.open('book-lab'));

/** A stored book's engine book, its pictures from the render pipeline (the book shown before let go). */
async function rendered(id: string): Promise<Opened> {
  const store = labBooks();
  const o = await store.open(id);
  if (!o.ok) return { ok: false, why: 'Ce livre ne s’ouvre pas.' };
  shown?.dispose();
  shown = new BookRenders(store, id, o.book);
  const book = engineBook(reader, shown, { thumbs: new Map(), priority: () => PRIORITY.near, ready: () => {} });
  return { ok: true, book };
}

/** The drawn book of the fixtures, in `shape`, through the render pipeline. */
export async function drawnLabBook(shape: BookShape): Promise<Opened> {
  const { drawnBook } = await import('@slopesque/book/fixtures');
  const made: BookWithPages = drawnBook(shape);
  await labBooks().create(made);
  return rendered(made.book.id);
}

export async function openBookFile(file: File): Promise<Opened> {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith('.mph')) return await rendered((await labBooks().importMph(file)).id);
    const text = await file.text();
    const json = name.endsWith('.html') ? MANIFEST.exec(text)?.[1] : text;
    if (!json) return { ok: false, why: 'Aucun manifeste dans ce fichier.' };
    return { ok: true, book: reader.readManifest(JSON.parse(json), null) };
  } catch (e) {
    return { ok: false, why: e instanceof Error ? e.message : String(e) };
  }
}
