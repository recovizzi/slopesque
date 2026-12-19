// A page's print alerts in a list (openspec add-book-app, « Contrôle d'impression », « Alertes contrôlées »; spec
// F-097, F-097e): each risk in one sentence — its dot, red for a danger, orange otherwise —, a click on it choosing
// its element (`onChoose`), and under it its fix when it has one (`onFix`: applied by the studio through the editor,
// one undo step) and « Contrôler » / « Contrôlé » (`onCheck`); a checked alert lightly tinted. No fix
// nor toggle where the book is not changed (null).
import type { PrintAlert } from '@slopesque/book';
import { PRINT_FIX_LABELS } from '@slopesque/book';
import { Button, Dot, Pressable, Stack, cls } from '../../../design';
import { CheckToggle } from './CheckToggle';
import { levelColour } from './level';

export interface AlertListProps {
  alerts: readonly PrintAlert[];
  /** What the list is (« Alertes de la page 4 »). */
  label: string;
  onChoose(alert: PrintAlert): void;
  onFix: ((alert: PrintAlert) => void) | null;
  onCheck: ((alert: PrintAlert) => void) | null;
}

export function AlertList({ alerts, label, onChoose, onFix, onCheck }: AlertListProps) {
  return (
    <Stack as="ul" gap={3} align="stretch" aria-label={label}>
      {alerts.map(a => (
        <li key={a.key} className={cls('mph-print-alert', `is-${a.level}`, a.checked && 'is-checked')}>
          <Pressable bare className="mph-print-risk" onClick={() => onChoose(a)}>
            <Dot color={levelColour(a.level)} aria-hidden="true" />
            <span>{a.message}</span>
          </Pressable>
          {((onFix && a.fix) || onCheck) && (
            <Stack as="span" dir="row" wrap align="center" gap={2}>
              {onFix && a.fix && (
                <Button variant="ghost" size="xs" onClick={() => onFix(a)}>
                  {PRINT_FIX_LABELS[a.fix]}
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
