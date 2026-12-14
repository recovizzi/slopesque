// The « Impression » section of the Page tab (openspec add-book-app, « Contrôle d'impression »; spec F-097, F-095):
// « Rien à signaler pour l'impression. », or each risk in one sentence — its dot, red for a danger, orange otherwise —,
// a click on it choosing its element (`onChoose`), and its fix under it when it has one (`onFix`: applied by the
// studio through the editor, one undo step); then « Repères d'impression », the marks shown in the editor or not.
import { PRINT_FIX_LABELS, type PrintAlert } from '@slopesque/book';
import { Button, Dot, DrawerHeading, Icon, Note, Pressable, Stack, Switch, cls } from '../../../design';

export const NOTHING_TO_SAY = 'Rien à signaler pour l’impression.';

export interface PrintCheckSectionProps {
  alerts: readonly PrintAlert[];
  /** An alert chosen: its layers chosen in the editor. */
  onChoose: (layerIds: string[]) => void;
  onFix: (alert: PrintAlert) => void;
  marksShown: boolean;
  onMarksShown: (shown: boolean) => void;
}

export function PrintCheckSection({ alerts, onChoose, onFix, marksShown, onMarksShown }: PrintCheckSectionProps) {
  return (
    <section className="mph-print" aria-label="Impression">
      <DrawerHeading>Impression</DrawerHeading>
      {alerts.length === 0 ? (
        <Note>
          <Icon name="check" size={13} /> {NOTHING_TO_SAY}
        </Note>
      ) : (
        <Stack as="ul" gap={4} align="start">
          {alerts.map(a => (
            <li key={a.key} className={cls('mph-print-alert', `is-${a.level}`)}>
              <Pressable className="mph-print-risk" onClick={() => onChoose(a.layerIds)}>
                <Dot color={a.level === 'danger' ? 'var(--danger)' : 'var(--warn)'} aria-hidden="true" />
                <span>{a.message}</span>
              </Pressable>
              {a.fix && (
                <Button variant="ghost" size="xs" onClick={() => onFix(a)}>
                  {PRINT_FIX_LABELS[a.fix]}
                </Button>
              )}
            </li>
          ))}
        </Stack>
      )}
      <Switch checked={marksShown} onChange={onMarksShown} label="Repères d’impression" />
    </section>
  );
}
