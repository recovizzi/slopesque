// The Hold'em's announcements over the table (useCardsQueue shows each a moment): the blinds going up, an all-in, a
// player out, the game's winner, and the hand's end in the foreground — for a pot, who takes it and how much, his two
// cards and the board, the 5 cards of his hand brought forward, its name (also when the others folded).
import { Holdem as H } from '@slopesque/engines';
import { Fragment } from 'react';
import { HoldemCard } from './Chips';
import { fmt, handTitle, handWho, placeName } from './model';

export const LevelAnnounce = ({ sb, bb }: { sb: number; bb: number }) => (
  <div className="announce-box take">
    <small>Nouveau niveau</small>
    Les blindes montent
    <span className="ann-bid">{`${fmt(sb)} / ${fmt(bb)}`}</span>
  </div>
);

export const OutAnnounce = ({ name, place, me }: { name: string; place: number; me: boolean }) => (
  <div className="announce-box take">
    <small>{me ? 'Tu es éliminé' : 'Éliminé'}</small>
    {name}
    <span className="ann-bid">{`${placeName(place)} place`}</span>
  </div>
);

export const WinAnnounce = ({ name, me }: { name: string; me: boolean }) => (
  <div className="announce-box take">
    <small>Fin de la partie</small>
    {me ? 'Tu gagnes' : `${name} gagne`}
    <span className="ann-bid">1re place</span>
  </div>
);

export const AllinAnnounce = ({ name, amount }: { name: string; amount: number }) => (
  <div className="announce-box take hd-allin">
    <small>Tapis</small>
    {name}
    <span className="ann-bid">{fmt(amount)}</span>
  </div>
);

export interface HandAnnounceProps {
  g: H.Holdem;
  award: H.Award;
  name: (seat: string) => string;
  /** My seat. */
  me: string;
  /** How many pots were played. */
  pots: number;
}

export function HandAnnounce({ g, award, name, me, pots }: HandAnnounceProps) {
  const r = g.result!,
    five = new Set(r.best[award.winners[0]!]?.five ?? []);
  const card = (cd: H.HCard) => (
    <span key={cd.id} className={`hd-win-card ${five.has(cd.id) ? 'is-best' : 'is-dim'}`}>
      <HoldemCard card={cd} />
    </span>
  );
  return (
    <div className="announce-box hd-win">
      <small>{handTitle(r, award, pots)}</small>
      <span>
        {`${handWho(award, me, name)} `}
        <b className="hd-win-amount">{fmt(award.amount)}</b>
      </span>
      <div className="hd-win-cards">
        {award.winners.map((w, i) => (
          <Fragment key={w}>
            {i > 0 && <span className="hd-win-plus">·</span>}
            <span className="hd-win-hole">{(g.holes[w] ?? []).filter(cd => cd.r).map(card)}</span>
          </Fragment>
        ))}
        {g.board.length ? (
          <>
            <span className="hd-win-plus">+</span>
            <span className="hd-win-board">{g.board.map(card)}</span>
          </>
        ) : (
          <small className="hd-win-none">avant le flop : ses deux cartes seules</small>
        )}
      </div>
      <span className="ann-bid">{award.hand || r.best[award.winners[0]!]?.name || ''}</span>
    </div>
  );
}
