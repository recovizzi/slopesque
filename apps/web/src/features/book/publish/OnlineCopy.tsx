// The open book's copy online (book-publish « État de publication d'un projet », « Prolonger, republier… », « Partager
// après la publication »; F-145b, F-145g, F-148): « En ligne jusqu'au 9 janv. (encore 26 j) », or, changed since,
// « Le livre en ligne date du 10 déc. ; tu l'as modifié depuis… » with « Republier »; its address shared (Share.tsx);
// « Prolonger » (nothing sent) and « Retirer… » (confirmed); the line that says who reads it, when it was published,
// its weight against the limit and my books online against the quota.
import { DAY_MS, EXPIRY_WARNING_DAYS, type Book } from '@slopesque/book';
import type { BookHosting, BookOnline } from '@slopesque/shared';
import { useState } from 'react';
import { Badge, Button, Note, Stack } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { RemoveDialog } from './MyBooks';
import { ShareLink } from './Share';
import { booksOnline, changedSince, onlineUntil, PUBLIC_WORDS, publishedOn } from './words';

export interface OnlineCopyProps {
  publish: NonNullable<Book['publish']>;
  title: string;
  /** The book's slug: its QR code's files are named after it. */
  slug: string;
  changed: boolean;
  now: number;
  hosting: BookHosting;
  /** The book as the server lists it (null: the list not read yet). */
  entry: BookOnline | null;
  /** My books online (null: not read yet). */
  count: number | null;
  /** Why « Republier » cannot be pressed now (the weight, the quota). */
  blocked: string | null;
  onRepublish(): void;
  onExtend(): Promise<boolean>;
  onRemove(): Promise<boolean>;
}

export function OnlineCopy(p: OnlineCopyProps) {
  const [busy, setBusy] = useState<'extend' | 'remove' | null>(null);
  const [asking, setAsking] = useState(false);
  const { publish, hosting } = p;
  const url = p.entry?.url ?? `${hosting.origin}/${publish.name}/`;
  const soon = Date.parse(publish.expiresAt) - p.now <= EXPIRY_WARNING_DAYS * DAY_MS;
  const act = (what: 'extend' | 'remove') => {
    setBusy(what);
    void (what === 'extend' ? p.onExtend : p.onRemove)().finally(() => {
      setBusy(null);
      setAsking(false);
    });
  };
  const facts = [
    publishedOn(publish.lastAt, hosting.lifetimeDays),
    p.entry && `${formatBytes(p.entry.bytes)} sur ${formatBytes(hosting.maxBytes)}`,
    p.count !== null && booksOnline(p.count, hosting.bookLimit),
  ].filter(Boolean);
  return (
    <Stack gap={4} className="mph-pub-online">
      <div>
        <Badge tone={soon ? 'danger' : p.changed ? 'wait' : 'ok'} icon={soon ? 'clock' : 'globe'}>
          {onlineUntil(publish.expiresAt, p.now, hosting.lifetimeDays)}
        </Badge>
      </div>
      {p.changed && (
        <Note tone="pending" as="div" className="mph-pub-changed">
          {changedSince(publish.lastAt, hosting.lifetimeDays)}{' '}
          <Button size="sm" icon="upload" blocked={p.blocked} onClick={p.onRepublish}>
            Republier
          </Button>
        </Note>
      )}
      <ShareLink url={url} bookId={publish.bookId} slug={p.slug}>
        <Stack dir="row" wrap gap={2} align="center">
          <Button variant="ghost" size="sm" icon="clock" busy={busy === 'extend'} onClick={() => act('extend')}>
            Prolonger
          </Button>
          <Button variant="danger" size="sm" onClick={() => setAsking(true)}>
            Retirer…
          </Button>
        </Stack>
      </ShareLink>
      <Note>
        {PUBLIC_WORDS} {facts.join(' · ')}.
      </Note>
      {asking && (
        <RemoveDialog
          title={p.title}
          busy={busy === 'remove'}
          onConfirm={() => act('remove')}
          onCancel={() => setAsking(false)}
        />
      )}
    </Stack>
  );
}
