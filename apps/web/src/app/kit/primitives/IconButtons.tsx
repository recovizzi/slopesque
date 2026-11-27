// ?kit: IconButton, in both sizes.
import { IconButton } from '../../../design';

export const title = 'IconButton';
export const order = 20;

export default function IconButtons() {
  return (
    <div className="kit-row">
      <IconButton icon="sidebar" label="Joueurs" />
      <IconButton icon="close" label="Fermer" />
      <IconButton icon="send" label="Envoyer" />
      <IconButton icon="close" label="Fermer" size="sm" />
      <IconButton icon="crown" label="Donner le rôle d'hôte" size="sm" />
    </div>
  );
}
