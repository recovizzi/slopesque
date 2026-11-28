// ?kit: the Tarot's bidding (features/cards/tarot/TarotBid.tsx: BidCards, on features/cards/ChoiceCard.tsx) — the
// contracts as cards, their name and the points to make in two corners: at rest; hovered and focused (shown here as
// forced states: the half-cards out); my Garde taken (DEAL); my Prise outbid by Léa's Garde (CANCEL over DEAL); after
// Léa's Garde, a Prise never taken (CANCEL), hovered (nothing); not my turn; then with my hand under the felt
// (features/cards/tarot/TarotMe.tsx: the trumps' pill at its top left), at 4 and at 5; then one to play with (a click
// plays a contract, « Léa surenchérit » outbids it) — at the panel's two widths. Static data: nothing is dealt.
import { useState, type ReactNode } from 'react';
import type { Tarot as TA } from '@slopesque/engines';
import { Button, cssVars } from '../../../design';
import { CONTRACTS, type Contract } from '../../../features/cards/tarot/contracts';
import { BidCards, type BidCardsProps } from '../../../features/cards/tarot/TarotBid';
import { TarotMe } from '../../../features/cards/tarot/TarotMe';
import { HAND_4, HAND_5, KIT_ACT, KIT_WIDTHS, kitName, ME, tarotAt } from './tarot-states';

export const title = 'Enchères du Tarot';
export const order = 47;

const ALL = ['pass', 'prise', 'garde', 'sans', 'contre'] as const;
const LEA = { bid: 'garde', by: 'Léa' } as const;
type State = Omit<BidCardsProps, 'onBid'>;
const REST: State = { bouts: 1, open: ALL, said: null, best: null };
/** `kit`: the class of a forced state (kit.css). */
const STATES: { id: string; name: string; s: State; kit?: string }[] = [
  { id: 'rest', name: 'à moi, au repos', s: REST },
  { id: 'hover', name: 'la Garde survolée', s: REST, kit: 'kit-peek-garde' },
  { id: 'focus', name: 'la Garde au clavier (Tab)', s: REST, kit: 'kit-focus-garde' },
  {
    id: 'deal',
    name: 'ma Garde (DEAL)',
    s: { bouts: 1, open: [], said: 'garde', best: { bid: 'garde', by: 'toi' }, waiting: 'Malo' },
  },
  {
    id: 'outbid',
    name: 'ma Prise dépassée (DEAL + CANCEL)',
    s: { bouts: 1, open: [], said: 'prise', best: LEA, waiting: 'Malo' },
  },
  {
    id: 'cancel',
    name: 'après la Garde de Léa (CANCEL), la Prise survolée : rien',
    s: { bouts: 2, open: ['pass', 'sans', 'contre'], said: null, best: LEA },
    kit: 'kit-peek-prise',
  },
  { id: 'wait', name: 'pas mon tour', s: { bouts: 1, open: [], said: null, best: null, waiting: 'Malo' } },
];
const TABLES = [
  { id: 'four', name: 'avec ma main, à 4 (1 bout)', t: tarotAt({ seats: 4, hand: HAND_4 }) },
  { id: 'five', name: 'avec ma main, à 5 (3 bouts)', t: tarotAt({ seats: 5, hand: HAND_5, before: ['pass'] }) },
];
const none = () => undefined;

/** To play with: a contract chosen is played (its pop, its DEAL), then Léa outbids it (CANCEL over the DEAL). */
function Live() {
  const [said, setSaid] = useState<TA.Bid | null>(null),
    [playing, setPlaying] = useState<Contract | null>(null),
    [over, setOver] = useState<Contract | null>(null);
  const top = over ?? (said && said !== 'pass' ? said : null);
  const higher = said && said !== 'pass' ? CONTRACTS[CONTRACTS.indexOf(said) + 1] : undefined;
  const bid = (b: TA.Bid) => {
    if (b === 'pass') return setSaid(b);
    setPlaying(b);
    setTimeout(() => {
      setPlaying(null);
      setSaid(b);
    }, 260);
  };
  return (
    <div className="kit-live">
      <BidCards
        bouts={1}
        open={said ? [] : ALL}
        said={said}
        best={top && { bid: top, by: over ? 'Léa' : 'toi' }}
        playing={playing}
        onBid={bid}
      />
      <span className="kit-live-tools">
        <Button
          size="sm"
          variant="ghost"
          data-kit-action="outbid"
          disabled={!higher || !!over}
          onClick={() => setOver(higher!)}
        >
          Léa surenchérit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          data-kit-action="reset"
          onClick={() => {
            setSaid(null);
            setOver(null);
          }}
        >
          Recommencer
        </Button>
      </span>
    </div>
  );
}

/** A row: its name, then the stage's bottom at a panel's width. */
const Row = ({ id, name, kit, children }: { id: string; name: string; kit?: string; children: ReactNode }) => (
  <div className="kit-bids-row">
    <span>{name}</span>
    <div className={`kit-bid${kit ? ` ${kit}` : ''}`} data-bid={id}>
      <div className="cards-game tarot">
        <div className="cg-me">{children}</div>
      </div>
    </div>
  </div>
);

export default function TarotContractsDemo() {
  return (
    <div className="kit-bids">
      {KIT_WIDTHS.map(width => (
        <div key={width.id} className="kit-bids-width" style={cssVars({ w: `${width.w}px` })}>
          <h3>{width.name}</h3>
          {STATES.map(st => (
            <Row key={st.id} id={`tarot-${width.id}-${st.id}`} name={st.name} kit={st.kit}>
              <BidCards {...st.s} onBid={none} />
            </Row>
          ))}
          {TABLES.map(tb => (
            <Row key={tb.id} id={`tarot-${width.id}-${tb.id}`} name={tb.name}>
              <TarotMe t={tb.t} me={ME} name={kitName} act={KIT_ACT} />
            </Row>
          ))}
          <Row id={`tarot-${width.id}-live`} name="à essayer (clic, survol, Tab)">
            <Live />
          </Row>
        </div>
      ))}
    </div>
  );
}
