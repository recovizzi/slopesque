// The middle of the Coinche's table: the best bid so far while bidding, the trick (each card above its player's name;
// the trick just taken stays until it goes to its winner), the last trick until it is gathered; and the deal's count
// in the foreground (once its last trick is gathered) — made or fallen, each team's points, the score sheet, then the
// next deal (« Continuer », who is ready, the time left) or the game's winner.
import { Coinche as CO } from '@slopesque/engines';
import { useServerNow } from '../../../app/hooks';
import { Button, cls, Note } from '../../../design';
import { formatDuration } from '../../../lib/time';
import { RoleBadge } from '../SeatPill';
import { CoincheCard, Contract } from './CoincheCard';
import { closedTrick, countLine, madeWords, trumpOf, winWords, type NextDeal } from './model';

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

/** The middle by phase: the bidding, the trick, the last trick before the count; a deal no one bid. */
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
  if (g.result) return count ? null : <Trick g={g} plays={g.lastTrick} name={name} closed />;
  return (
    <div className="cg-results">
      <h3>{g.note}</h3>
    </div>
  );
}

interface CoincheCountProps {
  g: G;
  /** My seat ('' : watching). */
  me: string;
  host: boolean;
  name: Name;
  /** The teams' names (« Nous », « Eux » for a player). */
  teamName: (t: 0 | 1) => string;
  next: NextDeal | null;
  onNext: () => void;
  onDeal: () => void;
}

/** The deal's count in the foreground. */
export function CoincheCount({ g, me, host, name, teamName: tn, next, onNext, onDeal }: CoincheCountProps) {
  const r = g.result!,
    a = r.attack,
    d = (1 - a) as 0 | 1;
  return (
    <div className="co-overlay" role="dialog" aria-label="Fin de la donne">
      <div className="co-overlay-card cg-results co-results">
        <h3>
          {`${madeWords(tn(a), r.made)} `}
          <Contract k={r.contract} />
        </h3>
        <Note>{countLine(r)}</Note>
        <ol>
          {([a, d] as (0 | 1)[]).map(t => (
            <li key={t}>
              <b>{tn(t)}</b>
              <RoleBadge>{t === a ? 'Preneurs' : 'Défense'}</RoleBadge>
              <span>{`${r.points[t]} pts`}</span>
              <span className="pts">{`+${r.score[t]}`}</span>
            </li>
          ))}
        </ol>
        <Sheet g={g} teamName={tn} />
        {g.over ? (
          <>
            <h3 className="co-winner">{winWords(g, tn(g.winner!))}</h3>
            {host ? (
              <Button size="big" data-action="cards-deal" onClick={onDeal}>
                Nouvelle partie
              </Button>
            ) : (
              <Note>L'hôte lance la partie suivante.</Note>
            )}
          </>
        ) : (
          next && <Next next={next} me={me} name={name} onNext={onNext} />
        )}
      </div>
    </div>
  );
}

/** The score sheet: the last deals, the contract and each team's points. */
function Sheet({ g, teamName: tn }: { g: G; teamName: (t: 0 | 1) => string }) {
  const last = g.history.slice(-6);
  if (!last.length) return null;
  return (
    <table className="co-sheet">
      <thead>
        <tr>
          <th>Donne</th>
          <th>Contrat</th>
          <th>{tn(0)}</th>
          <th>{tn(1)}</th>
        </tr>
      </thead>
      <tbody>
        {last.map(h => (
          <tr key={h.deal}>
            <td>{h.deal}</td>
            <td>{h.contract ? <Contract k={h.contract} /> : 'tous passent'}</td>
            <td>{h.score[0] ? `+${h.score[0]}` : '—'}</td>
            <td>{h.score[1] ? `+${h.score[1]}` : '—'}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={2}>Total</td>
          <td>{g.scores[0]}</td>
          <td>{g.scores[1]}</td>
        </tr>
      </tfoot>
    </table>
  );
}

/** The next deal: « Continuer » (or ready), who is ready, the seconds left. */
function Next({ next, me, name, onNext }: { next: NextDeal; me: string; name: Name; onNext: () => void }) {
  const ready = new Set(next.ready),
    mine = !!me && next.waiting.includes(me);
  return (
    <div className="co-next">
      {mine &&
        (ready.has(me) ? (
          <Button className="is-done" disabled>
            Prêt ✓
          </Button>
        ) : (
          <Button size="big" data-action="co-next" onClick={onNext}>
            Continuer
          </Button>
        ))}
      <ul className="co-ready">
        {next.waiting.map(s => (
          <li key={s} className={ready.has(s) ? 'is-ready' : undefined}>
            {`${name(s)}${ready.has(s) ? ' ✓' : ''}`}
          </li>
        ))}
      </ul>
      <Note>
        {next.waiting.length
          ? 'La donne suivante part quand tous ont cliqué « Continuer », ou'
          : 'La donne suivante part'}
        {' dans '}
        <Countdown at={next.at} />
        {' s.'}
      </Note>
    </div>
  );
}

/** The seconds left until the next deal (the server's time). */
function Countdown({ at }: { at: number }) {
  const now = useServerNow(1000);
  return <b data-countdown={at}>{formatDuration(at - now, 'seconds', { unit: false })}</b>;
}
