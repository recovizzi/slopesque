// La Coinche's bidding bar (BidBar): when my team is coinched, surcoinche or pass; on my turn, a value (a chip per
// value, a stack of chips for the capot), a trump (a card per trump: a suit, « sans atout » with empty corners, « tout
// atout » with a suit in each corner), pass, coinche, bid (« Annoncer 80 ♥ »); else who speaks. BidForm draws the
// choice from its props alone (the ?kit page shows it without a game).
import { Coinche as CO } from '@slopesque/engines';
import { Button } from '../../../design';
import { useKeyed } from '../Hand';
import type { TableActions } from '../model';
import { ChipStackToggle, ChipToggle, TrumpToggle } from '../TableToggles';
import { Sign } from './CoincheCard';
import { bidReady, suitTitle, trumpLabel, valueLabel, valueName, valueTone, type BidChoice } from './model';

type G = CO.Coinche;
const NO_BID: BidChoice = { value: null, suit: null };

export interface BidFormProps {
  /** The values I may still bid (above the last bid); the others are shown disabled. */
  open: number[];
  bid: BidChoice;
  onChoose: (b: BidChoice) => void;
  /** « Coincher » offered (an opponent's bid, not a capot). */
  coinche?: boolean;
  onSay: (kind: 'pass' | 'coinche') => void;
  onBid: (value: number, suit: CO.Trump) => void;
  /** Everything shown, nothing clickable (the ?kit page: not my turn). */
  disabled?: boolean;
}

/** My bid: the values (chips, the capot's stack), the trumps (cards), pass, coinche, bid. */
export function BidForm({ open, bid, onChoose, coinche, onSay, onBid, disabled }: BidFormProps) {
  const ready = !disabled && bidReady(bid, open);
  return (
    <>
      <div className="cg-actions co-actions co-chips">
        {CO.VALUES.map(x => {
          const look = {
            'data-action': 'co-value',
            'data-v': x,
            label: valueLabel(x),
            disabled: disabled || !open.includes(x),
            pressed: bid.value === x,
            onClick: () => onChoose({ ...bid, value: x }),
          };
          return x === CO.CAPOT ? (
            <ChipStackToggle key={x} word="Capot" title="Tous les plis : 500 points" {...look} />
          ) : (
            <ChipToggle key={x} tone={valueTone(x)} value={valueName(x)} {...look} />
          );
        })}
      </div>
      <div className="cg-actions co-actions">
        <span className="co-trumps">
          {CO.TRUMPS.map(x => (
            <TrumpToggle
              key={x}
              trump={x}
              data-action="co-suit"
              data-v={x}
              label={trumpLabel(x)}
              title={suitTitle(x)}
              disabled={disabled}
              pressed={bid.suit === x}
              onClick={() => onChoose({ ...bid, suit: x })}
            />
          ))}
        </span>
        <Button variant="ghost" data-action="co-pass" disabled={disabled} onClick={() => onSay('pass')}>
          Passer
        </Button>
      </div>
      <div className="cg-actions co-actions">
        {coinche && (
          <Button
            variant="danger"
            data-action="co-coinche"
            disabled={disabled}
            title="L'annonce adverse compte double ; les enchères s'arrêtent"
            onClick={() => onSay('coinche')}
          >
            Coincher
          </Button>
        )}
        <Button data-action="co-bid" disabled={!ready} onClick={() => ready && onBid(bid.value!, bid.suit!)}>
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

/** The bidding: surcoinche or pass when my team is coinched; else my bid; not my turn, who speaks. */
export function BidBar({ g, me, name, act }: { g: G; me: string; name: (seat: string) => string; act: TableActions }) {
  const [bid, setBid] = useKeyed(`${g.deal}:${g.turn}`, NO_BID),
    o = g.turn === me ? CO.options(g, me) : null;
  const say = (kind: 'pass' | 'coinche' | 'surcoinche') => act.send('coinche:say', { kind });
  if (!o)
    return (
      <div className="cg-actions">
        <span className="cg-hint">{g.turn ? `${name(g.turn)} parle…` : ''}</span>
      </div>
    );
  if (g.coincheBy)
    return (
      <div className="cg-actions co-actions">
        <span className="cg-hint">{`${name(g.coincheBy)} coinche ton équipe : surcoincher (×4) ?`}</span>
        <Button variant="ghost" data-action="co-pass" onClick={() => say('pass')}>
          Passer
        </Button>
        <Button variant="danger" data-action="co-surcoinche" disabled={!o.surcoinche} onClick={() => say('surcoinche')}>
          Surcoincher
        </Button>
      </div>
    );
  return (
    <BidForm
      open={o.values}
      bid={bid}
      onChoose={setBid}
      coinche={o.coinche}
      onSay={say}
      onBid={(value, suit) => act.send('coinche:say', { kind: 'bid', value, suit })}
    />
  );
}
