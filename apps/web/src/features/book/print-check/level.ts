// The colour of an alert's level (openspec add-book-app, « Contrôle d'impression »): red for a danger, orange for a
// warning — the dot of an alert, of a page in the list, of a binding line.
import type { PrintAlert } from '@slopesque/book';

/** A design token, as the CSS says it. */
export const levelColour = (level: PrintAlert['level']): string =>
  level === 'danger' ? 'var(--danger)' : 'var(--warn)';
