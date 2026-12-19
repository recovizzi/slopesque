// The home's backup reminder (openspec add-book-app, « Accueil »): the book not backed up for the longest, its days
// said, « Sauvegarder (.mph) » and « Plus tard » (put off for the panel's life).
import { daysSince } from '@slopesque/book';
import { Button, Note } from '../../../design';
import type { ProjectMeta } from '../storage';

const plural = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`;

export interface ReminderProps {
  book: ProjectMeta;
  now: number;
  onSave: () => void;
  onLater: () => void;
}

export function Reminder({ book, now, onSave, onLater }: ReminderProps) {
  return (
    <Note tone="pending" className="mph-reminder">
      « {book.title} » n’a pas de sauvegarde depuis{' '}
      {plural(daysSince(book.backupAt ?? book.createdAt, now), 'jour', 'jours')}.
      <span className="mph-reminder-actions">
        <Button size="sm" icon="download" onClick={onSave}>
          Sauvegarder (.mph)
        </Button>
        <Button size="sm" variant="ghost" onClick={onLater}>
          Plus tard
        </Button>
      </span>
    </Note>
  );
}
