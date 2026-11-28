// The middle of the Coinche's table: the best bid so far while bidding, the trick (each card above its player's name;
// the trick just taken stays until it goes to its winner), the last trick until it is gathered (the deal's count, in
// the foreground once it is: CoincheCount).
import { Coinche as CO } from '@slopesque/engines';
import { cls } from '../../../design';
import { CoincheCard, Contract } from './CoincheCard';
import { closedTrick, trumpOf } from './model';

type G = CO.Coinche;
type Name = (seat: string) => string;

/** A trick: each card above its player's name — on the felt (`on-table` and its id: the flights read where they
 *  are), or `plain` (the last trick shown again while hovered). */
export function Trick(props: { g: G; plays: CO.CPlay[]; name: Name; closed?: boolean; plain?: boolean }) {
  const { g, plays, name, closed, plain } = props,
    trump = trumpOf(g);
  return (
    <div className={cls('tarot-trick', closed && 'is-closed')}>
      {plays.map(p => (
        <span key={p.card.id} className="trick-card">
          <span className={plain ? 'pcard' : 'pcard on-table'} data-card={plain ? undefined : p.card.id}>
            <CoincheCard card={p.card} trump={trump} />
          </span>
          <small>{name(p.by)}</small>
        </span>
      ))}
    </div>
  );
}

/** The middle by phase: the bidding, the trick, the last trick before the count (CoincheCount, over the table). */
export function CoincheMiddle({ g, name, showLast, count }: { g: G; name: Name; showLast: boolean; count: boolean }) {
  if (g.phase === 'bid') {
    const k = g.contract;
    return (
      <div className="co-bidding">
        {k ? (
          <>
            <span className="co-best">
              <Contract k={k} />
            </span>
            <small>
              {name(k.by)}
              {g.coincheBy && ` · coinché par ${name(g.coincheBy)}`}
            </small>
          </>
        ) : (
          <small>Personne n'a encore annoncé</small>
        )}
      </div>
    );
  }
  if (g.phase === 'play') {
    const closed = closedTrick(g, showLast);
    return <Trick g={g} plays={closed ? g.lastTrick : g.trick} name={name} closed={closed} />;
  }
  return g.result && !count ? <Trick g={g} plays={g.lastTrick} name={name} closed /> : null;
}
