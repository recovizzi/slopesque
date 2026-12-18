// The book's binding lines (spec F-065b, F-097b; `@slopesque/book` `bookAlerts`): what printing asks
// of a soft book's pages — a stapled book's interior pages a multiple of four, not too many to staple; a perfect bound
// book's not too few —, each a sentence with its dot, advice, never a block; under it, its fix when the book can be
// changed there (`fix`): « Ajouter 2 pages » (blank pages at the end), « Passer en dos carré collé » or « Passer en non
// relié (agrafé) » (the binding changed), each one step of the structure's history; and « Contrôler » / « Contrôlé »
// (F-097e: a line checked stays, tinted). Nothing when there is nothing to say. Shown on the way to the printer only
// (the print report, the Impression tab's « Tout le livre »), never while editing.
import { fillLabel, rebindLabel, type Binding, type BookAlert } from '@slopesque/book';
import { Button, cls, Dot, Stack } from '../../../design';
import { CheckToggle } from './CheckToggle';
import { levelColour } from './level';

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
  /** « Contrôler » / « Contrôlé » of a line (null: the book is not changed here). */
  onCheck: ((alert: BookAlert) => void) | null;
}

export function BindingAlerts({ alerts, fix, onCheck }: BindingAlertsProps) {
  if (!alerts.length) return null;
  return (
    <Stack as="ul" gap={3} align="stretch" aria-label="Reliure">
      {alerts.map(a => (
        <li key={a.rule} className={cls('mph-print-alert', a.checked && 'is-checked')}>
          <span className="mph-print-line">
            <Dot color={levelColour('warn')} aria-hidden="true" />
            <span>{a.message}</span>
          </span>
          {(fix || onCheck) && (
            <Stack as="span" dir="row" wrap align="center" gap={2}>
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
              {onCheck && <CheckToggle checked={a.checked} onToggle={() => onCheck(a)} />}
            </Stack>
          )}
        </li>
      ))}
    </Stack>
  );
}
