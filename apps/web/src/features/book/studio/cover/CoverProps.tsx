// What the cover's Page tab adds (openspec add-book-app, « Couvertures, tranche et gardes »; mockup cover-*; spec
// F-062b): the « Tranche » and « Gardes » encarts, each change given to the studio as a patch of the book. A book not
// bound has no spine (its settings stay in the book, unshown) and its endpapers are the inside of its soft cover.
import { hasSpine, type Book } from '@slopesque/book';
import { EndpaperProps } from './EndpaperProps';
import { SpineProps } from './SpineProps';

export interface CoverPropsProps {
  book: Book;
  /** The front cover's background, `#rrggbbaa` (null: none). */
  coverBackground: string | null;
  onChange: (patch: Partial<Pick<Book, 'spine' | 'endpapers'>>) => void;
  /** A picture kept among the book's assets: its id, or null (the failure already said). */
  putImage: (file: File) => Promise<string | null>;
  assetUrl: (id: string) => string | null;
}

export function CoverProps({ book, coverBackground, onChange, putImage, assetUrl }: CoverPropsProps) {
  return (
    <section className="mph-cover-props" aria-label="Couverture">
      {hasSpine(book) && (
        <SpineProps book={book} coverBackground={coverBackground} onChange={spine => onChange({ spine })} />
      )}
      <EndpaperProps
        book={book}
        coverBackground={coverBackground}
        onChange={endpapers => onChange({ endpapers })}
        putImage={putImage}
        assetUrl={assetUrl}
      />
    </section>
  );
}
