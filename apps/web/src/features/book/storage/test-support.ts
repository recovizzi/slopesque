// What the books' storage tests share: the three stores over their trees (the OPFS faked: src/testing/opfs.ts;
// IndexedDB: fake-indexeddb), each tree spied (the paths written, in order), and books to keep in them.
import 'fake-indexeddb/auto';
import { createBook, type BookShape, type BookWithPages, type Page } from '@slopesque/book';
import { addLayer, FULL_PROFILE, makeImage } from '@slopesque/draw';
import { fakeOpfs, type FakeOpfs } from '../../../testing/opfs';
import { IdbIndex, MemoryIndex } from './book-index';
import { TreeBooks } from './books';
import { IdbTree } from './idb-tree';
import { memoryLocks, type BookLocks } from './lock';
import { MemoryTree } from './memory-tree';
import { OpfsTree } from './opfs-tree';
import type { FileTree } from './tree';

export type Kind = 'opfs' | 'idb' | 'memory';
export const KINDS: readonly Kind[] = ['opfs', 'idb', 'memory'];

export const T0 = Date.parse('2026-12-14T10:00:00.000Z');

/** A tree that records the paths it writes and removes. */
export class SpyTree implements FileTree {
  readonly writes: string[] = [];
  readonly removes: string[] = [];
  constructor(readonly inner: FileTree) {}
  read(p: string) {
    return this.inner.read(p);
  }
  write(p: string, d: Blob) {
    this.writes.push(p);
    return this.inner.write(p, d);
  }
  remove(p: string) {
    this.removes.push(p);
    return this.inner.remove(p);
  }
  removeDir(p: string) {
    this.removes.push(`${p}/`);
    return this.inner.removeDir(p);
  }
  list(p: string) {
    return this.inner.list(p);
  }
  size(p: string) {
    return this.inner.size(p);
  }
}

export interface Made {
  store: TreeBooks;
  tree: SpyTree;
  scope: string;
  opfs: FakeOpfs | null;
  /** The clock the store reads (moved by the test). */
  clock: { now: number };
}

let count = 0;
/** A store of this kind; `share`: the same scope, OPFS and locks as another one (a second panel of the origin). */
export async function make(kind: Kind, share?: { scope: string; opfs: FakeOpfs | null; locks: BookLocks }) {
  const scope = share?.scope ?? `http://127.0.0.1:23100|test-${kind}-${++count}`;
  const locks = share?.locks ?? memoryLocks();
  const clock = { now: T0 };
  const now = () => clock.now;
  let opfs: FakeOpfs | null = null;
  let inner: FileTree;
  if (kind === 'opfs') {
    opfs = share?.opfs ?? fakeOpfs();
    inner = await OpfsTree.open(opfs.root, scope);
  } else inner = kind === 'idb' ? await IdbTree.open(scope) : new MemoryTree();
  const tree = new SpyTree(inner);
  const index = kind === 'memory' ? new MemoryIndex() : await IdbIndex.open(scope);
  const store = new TreeBooks(kind, tree, index, locks, scope, now);
  return { made: { store, tree, scope, opfs, clock } satisfies Made, locks };
}

let ids = 0;
/** A new blank book (its own ids). */
export const newBook = (title = 'Pipo le petit nuage', shape: BookShape = 'square', interiorPages = 4): BookWithPages =>
  createBook({ title, author: 'Léa', shape, interiorPages, now: new Date(T0 + ++ids) });

/** The page with a picture (a 10 px square) of the asset `assetId`. */
export function withPicture(page: Page, assetId: string): Page {
  const doc = page.draw;
  const d = { ...doc, assets: { ...doc.assets, [assetId]: { mime: 'image/webp', w: 10, h: 10, bytes: 4 } } };
  const r = addLayer(d, makeImage(d, { asset: assetId, w: 10, h: 10 }, { x: 5, y: 5 }), FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return { ...page, draw: r.doc };
}

/** A small « picture » (its bytes are what is kept, by fingerprint). */
export const picture = (text: string) => new Blob([text], { type: 'image/webp' });
