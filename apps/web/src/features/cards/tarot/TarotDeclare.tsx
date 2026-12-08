// What I declare at the Tarot: the announcements before my first card and the call at 5 (TarotMe.tsx shows them): the
// chelem, confirmed first in a ConfirmDialog (its points from the engine); a poignée as a piece of the table — a small
// fan of golden trumps, its name, its number of trumps, its bonus on a chip — whose own trumps (those the engine shows:
// the player doesn't choose) fan out above it while it is hovered or focused, like the contracts' half-cards; the cards
// to call at 5, the one in my hand marked « seul ». Every name for a screen reader says it all. Spec: openspec
// refactor-architecture, card-games « Confirmer un chelem », « Montrer une poignée », « Le Roi appelé dans ma main ».
import { useContext, useState } from 'react';
import { Tarot as TA } from '@slopesque/engines';
import { Button, ConfirmDialog, cssVars, Pressable } from '../../../design';
import { ChipFace } from '../Chip';
import type { ChipTone } from '../model';
import { TableBadge } from '../SeatPill';
import { TRUMP_EMOJI, TrumpArtContext, trumpLabel } from '../faces';
import { callLabel, CHELEM_ASK, handfulTerms } from './announces';
import { TarotCard } from './TarotCard';

type TCard = TA.TCard;

/** « Annoncer un chelem », then its confirmation: sent only when confirmed. */
export function ChelemButton({ onAnnounce }: { onAnnounce: () => void }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" data-action="tarot-chelem" onClick={() => setAsk(true)}>
        Annoncer un chelem
      </Button>
      {ask && (
        <ConfirmDialog
          title={CHELEM_ASK.title}
          confirm={CHELEM_ASK.confirm}
          className="tarot-chelem-confirm"
          onConfirm={() => {
            setAsk(false);
            onAnnounce();
          }}
          onCancel={() => setAsk(false)}
        >
          {CHELEM_ASK.line}
        </ConfirmDialog>
      )}
    </>
  );
}

/** A poignée's chip: lighter to darker as it rises (as the contracts'). */
const HANDFUL_TONE: ChipTone[] = ['blanc', 'rouge', 'noir'];

/** A small fan of three golden trumps: the poignée's sign. */
const HandfulSign = () => (
  <svg className="handful-sign" viewBox="0 0 22 18" aria-hidden="true">
    {[0, 1, 2].map(k => (
      <rect
        key={k}
        className="handful-sign-card"
        x={3 + k * 4}
        y={3 - (k === 1 ? 1 : 0)}
        width="8"
        height="12"
        rx="1.5"
        transform={`rotate(${(k - 1) * 14} ${7 + k * 4} 16)`}
      />
    ))}
  </svg>
);

/** A trump of a poignée's fan: its number and its picture (the room's, else its emoji). */
function PeekCard({ card, k }: { card: TCard; k: number }) {
  const art = useContext(TrumpArtContext)[String(card.r)];
  return (
    <span className="handful-peek-card" style={cssVars({ k })}>
      <b>{trumpLabel(card.r)}</b>
      {art ? <img src={art.still ?? art.src} alt="" /> : <span>{TRUMP_EMOJI[card.r]}</span>}
    </span>
  );
}

/** A poignée I may show now: its sign, name, trumps and bonus; hovered or focused, the trumps it shows fan out. */
export function HandfulButton({
  hand,
  players,
  level,
  onShow,
}: {
  hand: TCard[];
  players: number;
  level: 1 | 2 | 3;
  onShow: () => void;
}) {
  const h = handfulTerms(hand, players, level),
    n = h.cards.length;
  return (
    <Pressable className="handful-btn" data-action="tarot-handful" data-v={level} aria-label={h.label} onClick={onShow}>
      <span className="handful-peek" aria-hidden="true" style={cssVars({ n })}>
        {h.cards.map((c, k) => (
          <PeekCard key={c.id} card={c} k={k - (n - 1) / 2} />
        ))}
      </span>
      <HandfulSign />
      <span className="handful-words">
        <span className="handful-name">{h.name}</span>
        <span className="handful-count">{h.count}</span>
      </span>
      <ChipFace tone={HANDFUL_TONE[level - 1]!} label={h.bonus} big />
    </Pressable>
  );
}

/** At 5, the cards the taker may call (engines' callable); the one in my hand: « seul » on it, and in its name. */
export function CallCards({
  cards,
  hand,
  players,
  onCall,
}: {
  cards: TCard[];
  hand: TCard[];
  players: number;
  onCall: (id: string) => void;
}) {
  return (
    <div className="cg-actions call">
      <span className="cg-hint">Appelle :</span>
      {cards.map(cd => {
        const mine = hand.some(x => x.id === cd.id),
          label = callLabel(cd, mine, players);
        return (
          <Pressable
            key={cd.id}
            className="call-card"
            data-action="tarot-call"
            data-v={cd.id}
            data-mine={mine || undefined}
            aria-label={label}
            title={label}
            onClick={() => onCall(cd.id)}
          >
            <TarotCard card={cd} className="small" />
            {mine && (
              <TableBadge kind="alone" size="xs" className="call-alone" aria-hidden="true">
                seul
              </TableBadge>
            )}
          </Pressable>
        );
      })}
    </div>
  );
}
