// The Tarot's bidding bar (TarotBidBar): the four contracts as cards in a small hand, weakest first, each with its
// multiplier (a chip), the points to make with my bouts and what happens to the chien (a small stack: face up, taken;
// face down, counted for me; face down sent away, to the defence); « Passe » a plain button. On my turn the cards are
// dealt in; one chosen is played (a short pop and its DEAL seal) before the bid goes; a contract below the best bid is
// greyed with a CANCEL stamp (over the DEAL of mine, outbid). BidCards draws it from its props alone (the ?kit page shows
// it without a game). Spec: openspec refactor-architecture, card-games « Barre d'enchères du Tarot ».
import { Tarot as TA } from '@slopesque/engines';
import { Button } from '../../../design';
import { reduced } from '../cards-anim';
import { ChipFace } from '../Chip';
import { ChoiceCard, ChoiceHand } from '../ChoiceCard';
import { useKeyed } from '../Hand';
import { plural, type TableActions } from '../model';
import {
  bidding,
  CONTRACT_TONE,
  CONTRACTS,
  contractLabel,
  contractState,
  DOG_LINE,
  DOG_TITLE,
  DOG_WORD,
  terms,
  type Best,
  type Contract,
} from './contracts';

type Bid = TA.Bid;
/** The pop of a contract played, before its bid is sent (choice-card.css: choice-play). */
const PLAY_MS = 260;

/** The chien as a small stack of three cards: face up (taken), face down (counted for me), face down going away (to
 *  the defence). */
export function DogMark({ fate }: { fate: TA.DogFate }) {
  const face = fate === 'taken' ? 'up' : 'down';
  return (
    <svg className={`dog-mark dog-${fate}`} viewBox="0 0 26 18" aria-hidden="true">
      {[0, 1, 2].map(k => (
        <rect
          key={k}
          className={`dog-card ${face}`}
          x={2 + k * 4}
          y={3 - k}
          width="9"
          height="13"
          rx="1.6"
          transform={`rotate(${(k - 1) * 9} ${6 + k * 4} 10)`}
        />
      ))}
      {fate === 'defence' && <path className="dog-away" d="M19 13.5l5-5m-3.2-.2h3.2v3.2" />}
    </svg>
  );
}

export interface BidCardsProps {
  /** My bouts now (the points to make: engines' NEED). */
  bouts: number;
  /** The bids I may say now (my turn), else none. */
  open: readonly Bid[];
  /** My bid, if I spoke. */
  said: Bid | null;
  /** The highest bid so far, and who said it. */
  best: Best | null;
  /** Who speaks, when it isn't me (« Léa parle… »). */
  waiting?: string;
  /** The contract I just played, its bid not yet sent (its pop, its seal). */
  playing?: Contract | null;
  /** `compact` (the table's): the name and the points to make on the card, the rest on half-cards on hover and focus;
   *  `full`: every detail on the card. */
  layout?: 'full' | 'compact';
  onBid: (b: Bid) => void;
}

/** The contracts' cards and « Passe ». */
export function BidCards({
  bouts,
  open,
  said,
  best,
  waiting,
  playing = null,
  layout = 'compact',
  onBid,
}: BidCardsProps) {
  const mine = open.length > 0;
  return (
    <div className={`cg-actions tarot-bid is-${layout}`}>
      <ChoiceHand label="Contrats" arriving={mine}>
        {CONTRACTS.map((c, i) => {
          const s = contractState(c, { open, said: playing ?? said, best }),
            t = terms(c, bouts);
          return (
            <ChoiceCard
              key={c}
              at={{ i, n: CONTRACTS.length }}
              layout={layout}
              name={t.name}
              corner={`${t.need} pts`}
              label={contractLabel(c, bouts, s, best)}
              tip={`${t.name} : ×${t.mult} · ${t.need} points à faire · ${DOG_TITLE[t.dog]}`}
              details={[
                { id: 'mult', icon: <ChipFace tone={CONTRACT_TONE[c]} />, text: `×${t.mult}` },
                {
                  id: 'need',
                  text: (
                    <>
                      <b>{`${t.need} pts`}</b>
                      <small>{plural(t.bouts, 'bout')}</small>
                    </>
                  ),
                },
                {
                  id: 'dog',
                  icon: <DogMark fate={t.dog} />,
                  text: layout === 'compact' ? DOG_LINE[t.dog] : DOG_WORD[t.dog],
                },
              ]}
              dealt={s.dealt}
              cancelled={s.cancelled}
              playing={playing === c}
              disabled={!s.open || playing !== null}
              data-action="tarot-bid"
              data-v={c}
              onClick={() => onBid(c)}
            />
          );
        })}
      </ChoiceHand>
      <span className="tarot-bid-side">
        <Button
          variant="ghost"
          size="sm"
          data-action="tarot-bid"
          data-v="pass"
          disabled={!open.includes('pass') || playing !== null}
          onClick={() => onBid('pass')}
        >
          Passe
        </Button>
        {!mine && (
          <span className="cg-hint">
            {said === 'pass'
              ? `Tu as passé${waiting ? ` · ${waiting} parle…` : ''}`
              : waiting
                ? `${waiting} parle…`
                : ''}
          </span>
        )}
      </span>
    </div>
  );
}

/** My side of the bidding: my contract cards from the table; a card chosen is played, then its bid sent. */
export function TarotBidBar({
  t,
  me,
  bouts,
  name,
  act,
  layout,
}: {
  t: TA.Tarot;
  me: string;
  bouts: number;
  name: (seat: string) => string;
  act: TableActions;
  layout?: 'full' | 'compact';
}) {
  const [playing, setPlaying] = useKeyed<Contract | null>(`${t.deal}:${t.turn}`, null),
    b = bidding(t, me, name);
  const say = (bid: Bid) => {
    if (bid === 'pass' || reduced()) return act.send('tarot:bid', { bid });
    setPlaying(bid);
    setTimeout(() => act.send('tarot:bid', { bid }), PLAY_MS);
    setTimeout(() => setPlaying(null), PLAY_MS + 2000); // refused (the turn still mine): the cards back in play
  };
  return (
    <BidCards
      bouts={bouts}
      {...b}
      waiting={t.turn && t.turn !== me ? name(t.turn) : undefined}
      playing={playing}
      layout={layout}
      onBid={say}
    />
  );
}
