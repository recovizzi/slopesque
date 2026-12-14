// The book in pages when the 3D cannot be shown (spec F-162, TS-LEC-25: no WebGL 2, or its context not back): the
// spread's pictures side by side (the cover alone when the book is closed), from the render pipeline.
import { useEffect, useState } from 'react';
import type { BookDims } from '@slopesque/book-reader';
import { screenTarget, type BookRenders } from '../render';
import type { Reader } from './reader';

export interface FlatSpreadProps {
  reader: Reader;
  renders: BookRenders;
  dims: BookDims;
  position: number;
}

/** The ids of the pages a position shows, left to right (null: an endpaper). */
function shown(r: Reader, renders: BookRenders, d: BookDims, position: number): (string | null)[] {
  const pages = renders.book.pages;
  const v = r.spreadView(d, position);
  if (v.closed === 'front') return [pages[0]?.id ?? null];
  if (v.closed === 'back') return [pages.at(-1)?.id ?? null];
  return [v.left, v.right].map(s => (s === null ? null : (pages[s]?.id ?? null)));
}

export function FlatSpread({ reader, renders, dims, position }: FlatSpreadProps) {
  const [urls, setUrls] = useState<(string | null)[]>([]);
  const ids = shown(reader, renders, dims, position).join(',');
  useEffect(() => {
    let live = true;
    const made: string[] = [];
    const target = screenTarget(renders.book);
    void Promise.all(
      ids.split(',').map(id => (id ? renders.picture(id, target).catch(() => null) : Promise.resolve(null))),
    ).then(blobs => {
      if (!live) return;
      const next = blobs.map(b => (b ? URL.createObjectURL(b) : null));
      made.push(...next.filter((u): u is string => u !== null));
      setUrls(next);
    });
    return () => {
      live = false;
      made.forEach(u => URL.revokeObjectURL(u));
    };
  }, [ids, renders]);
  return (
    <div className="mph-preview-flat" tabIndex={-1}>
      {urls.map((u, i) =>
        u ? (
          <img key={i} src={u} alt="" className="mph-preview-flat-page" />
        ) : (
          <span key={i} className="mph-preview-flat-page is-blank" />
        ),
      )}
    </div>
  );
}
