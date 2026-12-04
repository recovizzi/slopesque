// ?kit: Felt — the green felt of the card games (the card table's colours, as tokens): large (a table, the Paquets de
// cartes' terrain) holding a few cards, and small (a strip: a preview, a set's row). Static data.
import { Felt } from '../../../design';
import { CardBack, PlayingCard } from '../../../features/cards/PlayingCard';
import { TrumpCard } from '../../../features/cards/tarot/TarotCard';
import { KitItem } from '../parts';

export const title = 'Felt (tapis)';
export const order = 90;

export default function FeltDemo() {
  return (
    <div className="kit-felts">
      <KitItem label="lg : une table">
        <Felt className="kit-felt-lg">
          <PlayingCard value="A" suit="S" label="As de pique" className="kit-card" />
          <TrumpCard n={21} className="kit-card" />
          <CardBack className="kit-card" />
        </Felt>
      </KitItem>
      <KitItem label="sm : une bande">
        <Felt size="sm" className="kit-felt-sm">
          {[1, 2, 3, 4, 5].map(n => (
            <TrumpCard key={n} n={n} className="kit-mini" />
          ))}
        </Felt>
      </KitItem>
    </div>
  );
}
