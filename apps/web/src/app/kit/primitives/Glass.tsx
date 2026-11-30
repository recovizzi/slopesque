// ?kit: Glass, the glass surface of the round buttons as a block, over a light and a busy sample (a picture): a box
// (author · time, then a text) and a bar (a dark field, its placeholder, two icon buttons).
import { Glass, IconButton, TextInput } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Glass';
export const order = 21;

export default function Glasses() {
  return (
    <div className="kit-row kit-photo">
      <KitItem label="encart">
        <Glass className="kit-glass-box">
          <b>Léa</b> · 13:17
          <br />
          la vue depuis le col
        </Glass>
      </KitItem>
      <KitItem label="barre (form), son champ">
        <Glass as="form" className="kit-glass-bar" onSubmit={e => e.preventDefault()}>
          <TextInput aria-label="Répondre à l'image" placeholder="Répondre à l'image…" />
          <IconButton icon="plus" label="Ajouter un emoji" tip />
          <IconButton icon="send" label="Envoyer" tip />
        </Glass>
      </KitItem>
    </div>
  );
}
