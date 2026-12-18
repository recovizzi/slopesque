// The studio's own notes over its pages (openspec add-book-app, book-app « Atelier », « Gros livres »): a low panel
// (< 460 px high) — make it bigger, or « Plein écran » —, said once for the panel's life; a book of many pages — its
// export and its first reading once published take longer —, said once for that book.
import { Button, Note } from '../../../design';
import { useSeen } from '../memory';

export const LOW_NOTE =
  'Le panneau est bas : agrandis-le (son bord) ou passe en plein écran pour voir la page en grand.';
export const BIG_BOOK =
  'Ce livre a beaucoup de pages : l’export et le premier chargement du livre publié seront plus longs.';
/** Past this many interior pages, the big book's note. */
export const BIG_BOOK_PAGES = 48;

export interface StudioNotesProps {
  bookId: string;
  /** The book's pages, its covers counted. */
  pages: number;
  low: boolean;
  onFullscreen(): void;
}

export function StudioNotes({ bookId, pages, low, onFullscreen }: StudioNotesProps) {
  const [lowSeen, seeLow] = useSeen('studio-low');
  const [bigSeen, seeBig] = useSeen(`studio-big:${bookId}`);
  return (
    <>
      {low && !lowSeen && (
        <Note className="mph-studio-note mph-low-note">
          {LOW_NOTE}{' '}
          <Button size="xs" variant="ghost" icon="fullscreen" onClick={onFullscreen}>
            Plein écran
          </Button>
          <Button size="xs" variant="ghost" onClick={seeLow}>
            Compris
          </Button>
        </Note>
      )}
      {pages - 2 > BIG_BOOK_PAGES && !bigSeen && (
        <Note tone="pending" className="mph-studio-note">
          {BIG_BOOK}{' '}
          <Button size="xs" variant="ghost" onClick={seeBig}>
            Compris
          </Button>
        </Note>
      )}
    </>
  );
}
