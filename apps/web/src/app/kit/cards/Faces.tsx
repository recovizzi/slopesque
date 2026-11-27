// ?kit: the cards of every game (features/cards/) on the felt — faces of each suit, the back, the Tarot's trumps and
// Excuse, the small ones (the rules, a seat's count) and a card in short. Static data: nothing is dealt.
import { CardBack, PlayingCard } from '../../../features/cards/PlayingCard';
import { MiniCard, TrumpCard } from '../../../features/cards/tarot/TarotCard';
import { suitCard, trumpCard } from '../../../features/cards/tarot/model';
import { KitItem } from '../parts';

export const title = 'Cartes';
export const order = 10;

const FACES = [
  { value: 'A', suit: 'S', label: 'As de pique' },
  { value: 'D', suit: 'H', label: 'Dame de cœur' },
  { value: '10', suit: 'D', label: '10 de carreau' },
  { value: '7', suit: 'C', label: '7 de trèfle' },
] as const;

export default function Faces() {
  return (
    <div className="cards-game">
      <div className="cg-table kit-table">
        <div className="kit-row">
          {FACES.map(f => (
            <KitItem key={f.label} label={f.label}>
              <span className="pcard">
                <PlayingCard {...f} />
              </span>
            </KitItem>
          ))}
          <KitItem label="dos">
            <span className="pcard">
              <CardBack />
            </span>
          </KitItem>
        </div>
        <div className="kit-row">
          {[1, 7, 21, 0].map(n => (
            <KitItem key={n} label={n ? `atout ${n}` : 'Excuse'}>
              <span className="pcard">
                <TrumpCard n={n} />
              </span>
            </KitItem>
          ))}
        </div>
        <div className="kit-row">
          <KitItem label="small (règles)">
            <PlayingCard value="R" suit="S" label="Roi de pique" className="small" />
          </KitItem>
          <KitItem label="mini (une place)">
            <span className="seat-cards">
              <CardBack className="mini" />
              <b>8</b>
            </span>
          </KitItem>
          <KitItem label="en bref">
            <span className="kit-row">
              <MiniCard card={suitCard('H', 14)} />
              <MiniCard card={suitCard('S', 11)} />
              <MiniCard card={trumpCard(21)} />
              <MiniCard card={trumpCard(0)} />
            </span>
          </KitItem>
        </div>
      </div>
    </div>
  );
}
