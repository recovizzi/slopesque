// ?kit: Note (its tones), EmptyState, Choice.
import { Choice, EmptyState, Note } from '../../../design';

export const title = 'Note, EmptyState, Choice';
export const order = 50;
const none = () => undefined;

export default function Notes() {
  return (
    <div className="kit-col">
      <Note>Une aide, en petit.</Note>
      <Note tone="alert">Une erreur, dite tout de suite.</Note>
      <Note tone="pending">Appliqué à la fin du tour en cours.</Note>
      <Note tone="ok">Serveur joignable ✓</Note>
      <Note tone="danger">L'ancien code ne marchera plus.</Note>
      <EmptyState>Aucun salon : ajoute une clé, ou crée un salon.</EmptyState>
      <Choice title="Renouveler mon code" help="Même compte, nouveau code : tout est gardé." onClick={none} />
    </div>
  );
}
