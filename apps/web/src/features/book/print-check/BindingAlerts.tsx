// The book's binding lines (spec F-065b, F-097b; `@slopesque/book` `bookAlerts`): what a soft book asks of its pages —
// interior pages a multiple of four, not too many to staple —, each a sentence with its dot, informative, never a
// block; under the missing pages' line, its fix (« Ajouter 2 pages »: blank pages at the end, one step of the
// structure's history) when the book can be changed there (`onFill`). Nothing when there is nothing to say. Shown in
// the print report and in the book's « Reliure » settings.
import { fillLabel, type BookAlert } from '@slopesque/book';
import { Button, Dot, Stack } from '../../../design';

export interface BindingAlertsProps {
  alerts: readonly BookAlert[];
  /** The missing pages added (null: the book is not changed there). */
  onFill: (() => void) | null;
}

export function BindingAlerts({ alerts, onFill }: BindingAlertsProps) {
  if (!alerts.length) return null;
  return (
    <Stack as="ul" gap={3} align="start" aria-label="Reliure">
      {alerts.map(a => (
        <li key={a.rule} className="mph-print-alert">
          <span className="mph-print-line">
            <Dot color="var(--warn)" aria-hidden="true" />
            <span>{a.message}</span>
          </span>
          {a.fill > 0 && onFill && (
            <Button variant="ghost" size="xs" icon="plus" onClick={onFill}>
              {fillLabel(a.fill)}
            </Button>
          )}
        </li>
      ))}
    </Stack>
  );
}
