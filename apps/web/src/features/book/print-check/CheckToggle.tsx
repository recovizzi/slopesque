// The « Contrôler » / « Contrôlé » toggle of a print alert (openspec add-book-app, « Alertes contrôlées »; spec F-097e;
// R3-07): beside its fix, pressed once the alert is checked — the alert stays listed (its line lightly tinted: the
// caller's), no longer counted —, a click again gives it back.
import { Button } from '../../../design';

/** What the toggle says: what it does, then what was done. */
export const checkLabel = (checked: boolean) => (checked ? 'Contrôlé' : 'Contrôler');

export function CheckToggle({ checked, onToggle }: { checked: boolean; onToggle(): void }) {
  return (
    <Button
      variant="ghost"
      size="xs"
      icon={checked ? 'check' : undefined}
      pressed={checked}
      title={checked ? 'Contrôlé : ne compte plus. Cliquer pour le remettre à vérifier.' : 'Marquer comme contrôlé'}
      onClick={onToggle}
    >
      {checkLabel(checked)}
    </Button>
  );
}
