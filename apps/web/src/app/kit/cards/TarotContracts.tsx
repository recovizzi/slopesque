// ?kit: the Tarot's contracts as cards (features/cards/tarot/TarotBid.tsx: BidCards, on features/cards/ChoiceCard.tsx)
// — compact (the table's: the name and the points to make in two corners, the rest on half-cards that slide out on
// hover or focus) and full (every detail on the card); at rest; my Garde taken (DEAL); my Prise outbid by Léa's Garde
// (CANCEL over DEAL); a Prise never taken below the best bid (CANCEL); then one to play with (a click plays a
// contract, « Léa surenchérit » outbids it) — at the panel's two widths. Static data.
import { useState } from 'react';
import type { Tarot as TA } from '@slopesque/engines';
import { Button, cssVars } from '../../../design';
import { CONTRACTS, type Contract } from '../../../features/cards/tarot/contracts';
import { BidCards, type BidCardsProps } from '../../../features/cards/tarot/TarotBid';
import { KIT_WIDTHS } from './tarot-states';

export const title = 'Contrats du Tarot';
export const order = 47;

const ALL = ['pass', 'prise', 'garde', 'sans', 'contre'] as const;
type State = Omit<BidCardsProps, 'onBid' | 'layout'>;
const STATES: { id: string; name: string; s: State }[] = [
  { id: 'rest', name: 'à moi, au repos', s: { bouts: 1, open: ALL, said: null, best: null } },
  {
    id: 'deal',
    name: 'ma Garde (DEAL)',
    s: { bouts: 1, open: [], said: 'garde', best: { bid: 'garde', by: 'toi' }, waiting: 'Malo' },
  },
  {
    id: 'outbid',
    name: 'ma Prise dépassée (DEAL + CANCEL)',
    s: { bouts: 1, open: [], said: 'prise', best: { bid: 'garde', by: 'Léa' }, waiting: 'Malo' },
  },
  {
    id: 'cancel',
    name: 'après la Garde de Léa (CANCEL)',
    s: { bouts: 2, open: ['pass', 'sans', 'contre'], said: null, best: { bid: 'garde', by: 'Léa' } },
  },
];
const LAYOUTS = [
  { id: 'compact', name: 'compactes' },
  { id: 'full', name: 'complètes' },
] as const;
const none = () => undefined;

/** To play with: a contract chosen is played (its pop, its DEAL), then Léa outbids it (CANCEL over the DEAL). */
function Live({ layout }: { layout: 'full' | 'compact' }) {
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
        layout={layout}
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

export default function TarotContractsDemo() {
  return (
    <div className="kit-bids">
      {KIT_WIDTHS.map(width => (
        <div key={width.id} className="kit-bids-width" style={cssVars({ w: `${width.w}px` })}>
          <h3>{width.name}</h3>
          {LAYOUTS.map(layout =>
            STATES.map(st => (
              <div key={`${layout.id}-${st.id}`} className="kit-bids-row">
                <span>{`${layout.name} : ${st.name}`}</span>
                <div className="kit-bid" data-bid={`tarot-${width.id}-${layout.id}-${st.id}`}>
                  <div className="cards-game tarot">
                    <div className="cg-me">
                      <BidCards {...st.s} layout={layout.id} onBid={none} />
                    </div>
                  </div>
                </div>
              </div>
            )),
          )}
          {LAYOUTS.map(layout => (
            <div key={`${layout.id}-live`} className="kit-bids-row">
              <span>{`${layout.name} : à essayer (clic, survol, Tab)`}</span>
              <div className="kit-bid" data-bid={`tarot-${width.id}-${layout.id}-live`}>
                <div className="cards-game tarot">
                  <div className="cg-me">
                    <Live layout={layout.id} />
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
