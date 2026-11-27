// ?kit: Note (its tones, centred, at the size around it), Choice.
import { Choice, Note } from '../../../design';

export const title = 'Note, Choice';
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
      <Note align="center">Une aide centrée.</Note>
      <Note align="center" size="inherit">
        Une aide sous une action, à la taille du texte autour.
      </Note>
      <Choice title="Renouveler mon code" help="Même compte, nouveau code : tout est gardé." onClick={none} />
    </div>
  );
}
