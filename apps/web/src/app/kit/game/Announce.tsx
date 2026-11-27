// ?kit: Announce — an announcement over the stage, shown still (in a game, it pops up then fades): the take, a
// small line under the text, a plain text. (Its custom properties take effect once the card table's own copy of its
// rules, cards/faces.css, is gone: wave 3.) Static data.
import { Announce } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Announce';
export const order = 70;

export default function AnnounceDemo() {
  return (
    <div className="kit-row kit-results">
      <KitItem label="petite ligne, texte, pastille">
        <Announce still kicker="Fin des enchères" highlight="Garde">
          Léa prend
        </Announce>
      </KitItem>
      <KitItem label="une ligne sous le texte">
        <Announce still kicker="Poignée">
          Tom montre une simple poignée
          <small>20 points pour le camp qui gagnera la donne</small>
        </Announce>
      </KitItem>
      <KitItem label="texte seul">
        <Announce still>Chute !</Announce>
      </KitItem>
    </div>
  );
}
