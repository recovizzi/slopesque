// ?kit: La Coinche's bidding bar, before (plain buttons) and after (chips, a stack, cards), side by side: nothing
// chosen; a value and a trump; the capot; the values below the last bid disabled (and « Coincher »); everything
// disabled (not my turn — in a game, the bar is then replaced by « Léa parle… »). At the panel's usual width (the
// stage about 486 px) and at its narrowest (360 px: the stage about 336 px). Static data: nothing is played.
// A prototype (branch proto/coinche-gamified): the plain bar lives here only, until the choice is made.
import type { ReactNode } from 'react';
import { Coinche as CO } from '@slopesque/engines';
import { Button, cls, cssVars } from '../../../design';
import { BidForm } from '../../../features/cards/coinche/CoincheBid';
import { Sign } from '../../../features/cards/coinche/CoincheCard';
import { suitTitle, valueName, type BidChoice } from '../../../features/cards/coinche/model';

export const title = 'Enchères de la Coinche : avant / après';
export const order = 46;

interface State {
  id: string;
  name: string;
  open: number[];
  bid: BidChoice;
  coinche?: boolean;
  disabled?: boolean;
}
const ALL = CO.VALUES;
const STATES: State[] = [
  { id: 'none', name: 'rien de choisi', open: ALL, bid: { value: null, suit: null } },
  { id: 'chosen', name: 'une valeur et un atout', open: ALL, bid: { value: 100, suit: 'H' } },
  { id: 'capot', name: 'capot', open: ALL, bid: { value: CO.CAPOT, suit: 'S' } },
  {
    id: 'below',
    name: 'sous l’enchère (110) : désactivées',
    open: ALL.filter(v => v > 110),
    bid: { value: 130, suit: 'TA' },
    coinche: true,
  },
  { id: 'off', name: 'pas mon tour : tout désactivé', open: ALL, bid: { value: null, suit: null }, disabled: true },
];
const WIDTHS = [
  { id: 'usual', name: 'largeur habituelle (scène ≈ 486 px)', w: 486 },
  { id: 'narrow', name: 'la plus étroite (panneau 360 px, scène ≈ 336 px)', w: 336 },
];
const none = () => undefined;

/** The bar before: plain buttons (`Button xs pressed`, then the suits' buttons), as on main. */
function PlainBid({ open, bid, coinche, disabled }: State) {
  const ready = !disabled && bid.value !== null && bid.suit !== null && open.includes(bid.value);
  return (
    <>
      <div className="cg-actions co-actions co-values">
        {CO.VALUES.map(x => (
          <Button
            key={x}
            variant="ghost"
            size="xs"
            className="co-value"
            disabled={disabled || !open.includes(x)}
            pressed={bid.value === x}
          >
            {valueName(x)}
          </Button>
        ))}
      </div>
      <div className="cg-actions co-actions">
        <span className="co-suits">
          {CO.TRUMPS.map(x => (
            <Button
              key={x}
              variant="ghost"
              className={cls('co-suit-btn', !CO.isSuit(x) && 'co-word')}
              pressed={bid.suit === x}
              title={suitTitle(x)}
              disabled={disabled}
            >
              {CO.isSuit(x) ? <Sign suit={x} /> : x === 'SA' ? 'Sans atout' : 'Tout atout'}
            </Button>
          ))}
        </span>
        <Button variant="ghost" disabled={disabled}>
          Passer
        </Button>
        {coinche && <Button variant="danger">Coincher</Button>}
        <Button disabled={!ready}>
          {ready ? (
            <>
              {`Annoncer ${valueName(bid.value!)} `}
              <Sign suit={bid.suit!} />
            </>
          ) : (
            'Choisis une valeur et un atout'
          )}
        </Button>
      </div>
    </>
  );
}

const Stage = ({ id, children }: { id: string; children: ReactNode }) => (
  <div className="kit-bid" data-compare={id}>
    <div className="cards-game coinche">
      <div className="cg-me">{children}</div>
    </div>
  </div>
);

export default function BidCompare() {
  return (
    <div className="kit-compare-all">
      {WIDTHS.map(width => (
        <div
          key={width.id}
          className="kit-compare"
          style={cssVars({ w: `${width.w}px` })}
          data-compare-group={width.id}
        >
          <h3>{width.name}</h3>
          <div className="kit-compare-row">
            <span />
            <b>avant : boutons</b>
            <b>après : jetons et cartes</b>
          </div>
          {STATES.map(s => (
            <div key={s.id} className="kit-compare-row" data-compare-row={`${width.id}-${s.id}`}>
              <span>{s.name}</span>
              <Stage id={`${width.id}-${s.id}-before`}>
                <PlainBid {...s} />
              </Stage>
              <Stage id={`${width.id}-${s.id}-after`}>
                <BidForm
                  open={s.open}
                  bid={s.bid}
                  coinche={s.coinche}
                  disabled={s.disabled}
                  onChoose={none}
                  onSay={none}
                  onBid={none}
                />
              </Stage>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
