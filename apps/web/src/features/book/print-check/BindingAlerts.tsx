// The book's binding lines (spec F-065b, F-097b; R2B-02, R2B-04; `@slopesque/book` `bookAlerts`): what printing asks
// of a soft book's pages — a stapled book's interior pages a multiple of four, not too many to staple; a perfect bound
// book's not too few —, each a sentence with its dot, advice, never a block; under it, its fix when the book can be
// changed there (`fix`): « Ajouter 2 pages » (blank pages at the end), « Passer en dos carré collé » or « Passer en non
// relié (agrafé) » (the binding changed), each one step of the structure's history. Nothing when there is nothing to
// say. Shown on the way to the printer only (the print report), never while editing.
import { fillLabel, rebindLabel, type Binding, type BookAlert } from '@slopesque/book';
import { Button, Dot, Stack } from '../../../design';

/** What the lines' buttons do. */
export interface BindingFixes {
  /** The missing pages added. */
  fill(): void;
  /** The book bound otherwise. */
  rebind(binding: Binding): void;
}

export interface BindingAlertsProps {
  alerts: readonly BookAlert[];
  /** null: the book is not changed here (the lines alone). */
  fix: BindingFixes | null;
}

export function BindingAlerts({ alerts, fix }: BindingAlertsProps) {
  if (!alerts.length) return null;
  return (
    <Stack as="ul" gap={3} align="start" aria-label="Reliure">
      {alerts.map(a => (
        <li key={a.rule} className="mph-print-alert">
          <span className="mph-print-line">
            <Dot color="var(--warn)" aria-hidden="true" />
            <span>{a.message}</span>
          </span>
          {fix && a.fill > 0 && (
            <Button variant="ghost" size="xs" icon="plus" onClick={fix.fill}>
              {fillLabel(a.fill)}
            </Button>
          )}
          {fix && a.rebind && (
            <Button variant="ghost" size="xs" onClick={() => a.rebind && fix.rebind(a.rebind)}>
              {rebindLabel(a.rebind)}
            </Button>
          )}
        </li>
      ))}
    </Stack>
  );
}
