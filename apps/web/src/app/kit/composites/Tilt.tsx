// ?kit: Tilt — a card that leans toward the pointer (move the mouse over them), on the felt: a card (a <div>), a card
// that is a button (focusable: Tab shows its gold ring), one leaning as if the pointer were in its top-right corner
// (its variables set by hand: the capture's still picture), one picked up (`lifted`), a pile (cards stacked with
// translateZ). Static data.
import { Felt, Tilt, cssVars } from '../../../design';
import { CardBack, PlayingCard } from '../../../features/cards/PlayingCard';
import { TrumpCard } from '../../../features/cards/tarot/TarotCard';
import { KitItem } from '../parts';

export const title = 'Tilt, useTilt (carte qui penche)';
export const order = 84;

const LEANING = cssVars({ 'tilt-x': 9, 'tilt-y': 9, 'glare-x': '85%', 'glare-y': '15%', 'glare-o': 1 });

export default function TiltDemo() {
  return (
    <Felt className="kit-row kit-tilts">
      <KitItem label="div">
        <div className="kit-tilt">
          <Tilt>
            <PlayingCard value="D" suit="H" label="Dame de cœur" />
          </Tilt>
        </div>
      </KitItem>
      <KitItem label="bouton">
        <div className="kit-tilt">
          <Tilt as="button" max={14} aria-label="Atout 21, déplaçable" aria-roledescription="carte déplaçable">
            <TrumpCard n={21} />
          </Tilt>
        </div>
      </KitItem>
      <KitItem label="penchée (figée)">
        <div className="kit-tilt">
          <Tilt style={LEANING}>
            <TrumpCard n={1} />
          </Tilt>
        </div>
      </KitItem>
      <KitItem label="soulevée">
        <div className="kit-tilt">
          <Tilt as="button" lifted off aria-label="Dos, soulevé" aria-pressed>
            <CardBack />
          </Tilt>
        </div>
      </KitItem>
      <KitItem label="une pile">
        <div className="kit-tilt">
          <Tilt>
            <span className="kit-pile">
              <TrumpCard n={0} />
              <TrumpCard n={1} />
              <TrumpCard n={21} />
            </span>
          </Tilt>
        </div>
      </KitItem>
    </Felt>
  );
}
