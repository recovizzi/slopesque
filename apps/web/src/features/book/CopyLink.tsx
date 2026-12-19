// « Copier le lien », then « Lien copié » (or the clipboard's refusal) for a moment: the publication's, its list of
// books online and the book's card in the chat. Light: the chat's card loads with the panel.
import { Button, useCopy } from '../../design';

export function CopyLink({ url, quiet = false }: { url: string; quiet?: boolean }) {
  const { state, copy } = useCopy();
  return (
    <Button size="sm" variant={quiet ? 'ghost' : 'primary'} icon="copy" onClick={() => void copy(url)}>
      {state === 'ok' ? 'Lien copié' : state === 'fail' ? 'Copie refusée' : 'Copier le lien'}
    </Button>
  );
}
