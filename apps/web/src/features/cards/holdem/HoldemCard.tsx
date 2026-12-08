// A card of the Hold'em: the table's PlayingCard, its rank and suit, its name said.
import { memo } from 'react';
import { Holdem as H } from '@slopesque/engines';
import { PlayingCard } from '../faces';

/** A card of the Hold'em (52 cards, the Ace high). */
export const HoldemCard = memo(
  function HoldemCard({ card, className }: { card: H.HCard; className?: string }) {
    return <PlayingCard value={H.rankLabel(card.r)} suit={card.s} label={H.cardName(card)} className={className} />;
  },
  (a, b) => a.card.id === b.card.id && a.className === b.className,
);
