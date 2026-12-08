// The Hold'em's announcements over the table (useCardsQueue shows each a moment): the blinds going up, an all-in, a
// player out, the game's winner, and the hand's end in the foreground — for a pot, who takes it and how much, his two
// cards and the board, the 5 cards of his hand brought forward, its name (also when the others folded).
import { Holdem as H } from '@slopesque/engines';
import { Fragment } from 'react';
import { Announce } from '../../../design';
import { HoldemCard } from './HoldemCard';
import { fmt } from '../model';
import { handTitle, handWho, placeName } from './model';

export const LevelAnnounce = ({ sb, bb }: { sb: number; bb: number }) => (
  <Announce className="take" kicker="Nouveau niveau" highlight={`${fmt(sb)} / ${fmt(bb)}`}>
    Les blindes montent
  </Announce>
);

export const OutAnnounce = ({ name, place, me }: { name: string; place: number; me: boolean }) => (
  <Announce className="take" kicker={me ? 'Tu es éliminé' : 'Éliminé'} highlight={`${placeName(place)} place`}>
    {name}
  </Announce>
);

export const WinAnnounce = ({ name, me }: { name: string; me: boolean }) => (
  <Announce className="take" kicker="Fin de la partie" highlight="1re place">
    {me ? 'Tu gagnes' : `${name} gagne`}
  </Announce>
);

export const AllinAnnounce = ({ name, amount }: { name: string; amount: number }) => (
  <Announce className="take hd-allin" kicker="Tapis" highlight={fmt(amount)}>
    {name}
  </Announce>
);

interface HandAnnounceProps {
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
    <Announce
      className="hd-win"
      kicker={handTitle(r, award, pots)}
      highlight={award.hand || r.best[award.winners[0]!]?.name || ''}
    >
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
    </Announce>
  );
}
