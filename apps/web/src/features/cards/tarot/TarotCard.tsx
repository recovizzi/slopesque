// The Tarot's cards: a trump (faces/TrumpCard) or the Excuse with the table's pictures (TrumpArtContext), the suit
// cards (as the other games'), and a card in short (« R ♥️ »). A card is drawn again only when its own picture
// changes.
import { memo, useContext } from 'react';
import { Tarot as TA } from '@slopesque/engines';
import { cls } from '../../../design';
import { PlayingCard, TrumpArtContext, TrumpCard } from '../faces';
import { isRed, SUIT_EMOJI } from '../model';

type TCard = TA.TCard;

/** Any Tarot card: a trump, the Excuse (with the room's picture), or a suit card (1 … 10, V, C, D, R). */
export const TarotCard = memo(
  function TarotCard({ card, className }: { card: TCard; className?: string }) {
    const art = useContext(TrumpArtContext);
    return card.kind === 'suit' ? (
      <PlayingCard value={TA.suitLabel(card.r)} suit={card.s!} label={TA.cardName(card)} className={className} />
    ) : (
      <TrumpCard n={card.r} art={art[String(card.r)]} className={className} />
    );
  },
  (a, b) => a.card.id === b.card.id && a.className === b.className,
);

/** A card in short, readable at a glance: its letter and its suit (« R ♥️ »), or a trump's number. */
export const MiniCard = ({ card }: { card: TCard }) =>
  card.kind === 'suit' ? (
    <span className={cls('mini-card', isRed(card.s!) && 'red')} title={TA.cardName(card)}>
      {TA.suitLabel(card.r)}
      {SUIT_EMOJI[card.s!]}
    </span>
  ) : (
    <span className="mini-card is-trump" title={TA.cardName(card)}>
      {card.kind === 'excuse' ? '★' : card.r}
    </span>
  );
