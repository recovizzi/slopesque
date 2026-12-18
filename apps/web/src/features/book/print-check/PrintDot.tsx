// The print check's dot on a page of the page list (openspec add-book-app, « Contrôle d'impression »): nothing when the
// page has no alert, orange for warnings only, red when one is a danger; said « 2 alertes d'impression ».
import type { PageRef } from '@slopesque/book';
import { Dot } from '../../../design';
import { levelColour } from './level';

export type PrintDotProps = PageRef['printAlerts'] & { className?: string };

/** « 1 alerte d'impression », « 2 alertes d'impression ». */
export const alertsLabel = (n: number) => `${n} alerte${n > 1 ? 's' : ''} d’impression`;

export function PrintDot({ warn, danger, className }: PrintDotProps) {
  const n = warn + danger;
  if (!n) return null;
  return (
    <Dot
      role="img"
      aria-label={alertsLabel(n)}
      color={levelColour(danger ? 'danger' : 'warn')}
      className={className}
      data-level={danger ? 'danger' : 'warn'}
    />
  );
}
