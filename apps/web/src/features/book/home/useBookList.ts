// The home's list: the books of the store from its index (no book's file opened), each cover's thumbnail as an object
// URL (revoked when the list is read again or the home goes); then, once, the index set right against the books'
// folders in the background (a book another panel made, a folder gone) — the list read again when that changed it.
// `refresh` reads it again; the total weight is the books' sum (not the browser's estimate, which counts the origin). A
// list that does not read is said (`failed`), never shown as an empty one.
import type { ProjectMeta } from '@slopesque/book';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BookStore } from '../storage';

export interface ListedBook extends ProjectMeta {
  /** The cover's thumbnail as an object URL, null without one. */
  url: string | null;
}

const same = (a: readonly ProjectMeta[], b: readonly ProjectMeta[]) =>
  a.length === b.length && a.every((m, i) => m.id === b[i]?.id && m.updatedAt === b[i]?.updatedAt);

export function useBookList(store: BookStore) {
  const [version, setVersion] = useState(0);
  const [list, setList] = useState<ListedBook[] | null>(null);
  const [failed, setFailed] = useState(false);
  const checked = useRef(false);
  useEffect(() => {
    let live = true,
      urls: string[] = [];
    const show = (all: readonly ProjectMeta[]) => {
      if (!live) return;
      for (const u of urls) URL.revokeObjectURL(u);
      // the model is typed without the DOM: its Blob is the browser's here
      const books = all.map(b => ({ ...b, url: b.thumb ? URL.createObjectURL(b.thumb as Blob) : null }));
      urls = books.flatMap(b => (b.url ? [b.url] : []));
      setList(books);
      setFailed(false);
    };
    void store
      .list()
      .then(show)
      .catch(() => {
        if (!live) return;
        setList([]);
        setFailed(true);
      });
    return () => {
      live = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [store, version]);
  useEffect(() => {
    if (checked.current || list === null) return;
    checked.current = true;
    void store
      .reconcile()
      .then(fresh => {
        if (!same(fresh, list)) setVersion(v => v + 1);
      })
      .catch(() => {});
  }, [store, list]);
  const refresh = useCallback(() => setVersion(v => v + 1), []);
  const books = list ?? [];
  return { books, loaded: list !== null, failed, bytes: books.reduce((n, b) => n + b.bytes, 0), refresh };
}
