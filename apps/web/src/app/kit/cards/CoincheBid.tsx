// ?kit: La Coinche's bidding bar (features/cards/coinche/CoincheBid.tsx) — nothing chosen; a value and a trump; the
// capot; the values below the last bid disabled, with « Coincher » — at the panel's usual width (the stage about
// 486 px) and at its narrowest (360 px: the stage about 336 px). Static data: nothing is played.
import { Coinche as CO } from '@slopesque/engines';
import { cssVars } from '../../../design';
import { BidForm } from '../../../features/cards/coinche/CoincheBid';
import type { BidChoice } from '../../../features/cards/coinche/model';

export const title = 'Enchères de la Coinche';
export const order = 46;

const ALL = CO.VALUES;
const STATES: { id: string; name: string; open: number[]; bid: BidChoice; coinche?: boolean }[] = [
  { id: 'none', name: 'rien de choisi', open: ALL, bid: { value: null, suit: null } },
  { id: 'chosen', name: 'une valeur et un atout', open: ALL, bid: { value: 100, suit: 'H' } },
  { id: 'capot', name: 'capot', open: ALL, bid: { value: CO.CAPOT, suit: 'S' } },
  {
    id: 'below',
    name: 'au-dessus de 110, coincher',
    open: ALL.filter(v => v > 110),
    bid: { value: 130, suit: 'TA' },
    coinche: true,
  },
];
const WIDTHS = [
  { id: 'usual', name: 'largeur habituelle (scène ≈ 486 px)', w: 486 },
  { id: 'narrow', name: 'la plus étroite (panneau 360 px, scène ≈ 336 px)', w: 336 },
];
const none = () => undefined;

export default function CoincheBidDemo() {
  return (
    <div className="kit-bids">
      {WIDTHS.map(width => (
        <div key={width.id} className="kit-bids-width" style={cssVars({ w: `${width.w}px` })}>
          <h3>{width.name}</h3>
          {STATES.map(s => (
            <div key={s.id} className="kit-bids-row">
              <span>{s.name}</span>
              <div className="kit-bid" data-bid={`${width.id}-${s.id}`}>
                <div className="cards-game coinche">
                  <div className="cg-me">
                    <BidForm {...s} onChoose={none} onSay={none} onBid={none} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
