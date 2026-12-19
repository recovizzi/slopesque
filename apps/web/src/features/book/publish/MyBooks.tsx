// « Mes livres en ligne », under the publication (book-publish « Mes livres en ligne », « Retirer un livre »; F-145c,
// F-149b): each book of my account online — its title, its link, its weight, its end —, with « Copier le lien »,
// « Prolonger » and « Retirer… » (confirmed: « Le lien ne marchera plus. », the previews elsewhere may stay), a book
// published from another device too. The list follows each change at once (useMyBooks.ts).
import type { BookOnline } from '@slopesque/shared';
import { useState } from 'react';
import { Button, ConfirmDialog, List, ListRow, Note, Stack, useNow } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { CopyLink } from '../CopyLink';
import type { Mine } from './useMyBooks';
import { daysLeft, PREVIEWS_ELSEWHERE } from './words';

export interface MyBooksProps {
  mine: Mine;
  /** How long a book stays online, in days. */
  lifetimeDays: number;
  onExtend(bookId: string): Promise<boolean>;
  onRemove(bookId: string): Promise<boolean>;
  onReload(): void;
}

/** « Retirer… » confirmed (shared with the open book's own button). */
export function RemoveDialog({
  title,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  busy: boolean;
  onConfirm(): void;
  onCancel(): void;
}) {
  return (
    <ConfirmDialog
      title="Retirer ce livre ?"
      confirm="Retirer"
      busy={busy}
      subject={<b>{title}</b>}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      Le lien ne marchera plus. {PREVIEWS_ELSEWHERE} Le projet reste sur cet appareil.
    </ConfirmDialog>
  );
}

function Row({ book, now, p }: { book: BookOnline; now: number; p: MyBooksProps }) {
  const [busy, setBusy] = useState<'extend' | 'remove' | null>(null);
  const [asking, setAsking] = useState(false);
  const act = (what: 'extend' | 'remove') => {
    setBusy(what);
    void (what === 'extend' ? p.onExtend : p.onRemove)(book.bookId).finally(() => {
      setBusy(null);
      setAsking(false);
    });
  };
  return (
    <ListRow
      className="mph-pub-mine-row"
      title={book.title}
      help={
        <>
          <span className="mph-pub-url">{book.url}</span>
          <span>
            {formatBytes(book.bytes)} · {daysLeft(book.expiresAt, now, p.lifetimeDays)}
          </span>
        </>
      }
      aside={
        <Stack as="span" dir="row" wrap gap={2} align="center">
          <CopyLink url={book.url} quiet />
          <Button size="sm" variant="ghost" icon="clock" busy={busy === 'extend'} onClick={() => act('extend')}>
            Prolonger
          </Button>
          <Button size="sm" variant="danger" onClick={() => setAsking(true)}>
            Retirer…
          </Button>
          {asking && (
            <RemoveDialog
              title={book.title}
              busy={busy === 'remove'}
              onConfirm={() => act('remove')}
              onCancel={() => setAsking(false)}
            />
          )}
        </Stack>
      }
    />
  );
}

export function MyBooks(p: MyBooksProps) {
  const now = useNow(60_000);
  const { mine } = p;
  return (
    <Stack as="section" gap={3} className="mph-pub-mine" aria-label="Mes livres en ligne">
      <h3 className="mph-pub-heading">Mes livres en ligne</h3>
      {mine.kind === 'loading' && <Note>Chargement…</Note>}
      {mine.kind === 'failed' && (
        <Note tone="danger" as="div">
          {mine.message}{' '}
          <Button size="sm" variant="ghost" onClick={p.onReload}>
            Réessayer
          </Button>
        </Note>
      )}
      {mine.kind === 'ok' && !mine.books.length && <Note>Aucun livre en ligne pour le moment.</Note>}
      {mine.kind === 'ok' && mine.books.length > 0 && (
        <List variant="divided" className="mph-pub-mine-list">
          {[...mine.books]
            .sort((a, b) => a.expiresAt - b.expiresAt)
            .map(b => (
              <Row key={b.bookId} book={b} now={now} p={p} />
            ))}
        </List>
      )}
    </Stack>
  );
}
