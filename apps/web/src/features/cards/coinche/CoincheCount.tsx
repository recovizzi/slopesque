// The Coinche's deal count in the foreground, over the table (openspec card-games, « Entre deux donnes », « Résultats
// d'une donne au premier plan », « Résultats lisibles d'un coup d'œil »): the bidders made it or fell and by how much,
// each team's points (its players under its name, a robot's icon), the points to make and made, the game's score;
// each team's score part by part and the score sheet on demand; then the next deal (« Continuer », who is ready, the
// time left) or the game's winner. A deal no one bid: its note.
import { Coinche as CO } from '@slopesque/engines';
import { useClockSkew } from '../../../app/hooks';
import {
  Badge,
  Button,
  Countdown,
  HostNext,
  Note,
  ResultsPanel,
  ResultSteps,
  ScoreRow,
  Stack,
  cls,
} from '../../../design';
import type { WhoOf } from '../model';
import { SeatLabel, TableBadge } from '../SeatPill';
import { TableResults } from '../TableResults';
import { Contract } from './CoincheCard';
import { madeWords, winWords, type NextDeal } from './model';
import { coincheCount, coincheOutcome, coincheSteps } from './results';

type G = CO.Coinche;
type Name = (seat: string) => string;

interface CoincheCountProps {
  g: G;
  /** My seat ('' : watching). */
  me: string;
  host: boolean;
  who: WhoOf;
  name: Name;
  /** The teams' names (« Nous », « Eux » for a player; their players' names, watching). */
  teamName: (t: 0 | 1) => string;
  next: NextDeal | null;
  onNext: () => void;
  onDeal: () => void;
}

/** A team's players, each a robot's icon after his name if one plays the seat. */
function Players({ g, t, who, name }: { g: G; t: 0 | 1; who: WhoOf; name: Name }) {
  return g.seats
    .filter(s => CO.team(g, s) === t)
    .map((s, k) => (
      <span key={s}>
        {k > 0 && ' et '}
        <SeatLabel p={{ name: name(s), bot: who(s).bot }} />
      </span>
    ));
}

export function CoincheCount(props: CoincheCountProps) {
  const { g, me, host, who, name, teamName: tn, next, onNext, onDeal } = props,
    r = g.result;
  const after = g.over ? (
    <>
      <h3 className="co-winner">{winWords(g, tn(g.winner!))}</h3>
      <HostNext
        host={host}
        onNext={onDeal}
        label="Nouvelle partie"
        waiting="L'hôte lance la partie suivante."
        size="big"
        action="cards-deal"
      />
    </>
  ) : (
    next && <Next next={next} me={me} name={name} onNext={onNext} />
  );
  if (!r)
    return (
      <TableResults label="Fin de la donne">
        <ResultsPanel className="cg-results co-results" title={g.note} footer={after} />
      </TableResults>
    );
  const a = r.attack,
    d = (1 - a) as 0 | 1,
    seated = g.seats.includes(me);
  return (
    <TableResults label="Fin de la donne">
      <ResultsPanel
        className="cg-results co-results"
        title={
          <>
            {`${madeWords(tn(a), r.made)} `}
            <Contract k={r.contract} />
          </>
        }
        outcome={coincheOutcome(r)}
        tone={r.made ? 'ok' : 'danger'}
        breakdown={<ResultSteps steps={coincheSteps(g, r, tn)} />}
        details={
          <>
            <ResultSteps steps={coincheCount(r, a, tn)} />
            <ResultSteps steps={coincheCount(r, d, tn)} />
            <Sheet g={g} teamName={tn} />
          </>
        }
        footer={after}
      >
        {([a, d] as (0 | 1)[]).map(t => (
          <ScoreRow
            key={t}
            who={seated ? tn(t) : <Players g={g} t={t} who={who} name={name} />}
            detail={seated && <Players g={g} t={t} who={who} name={name} />}
            badge={<TableBadge>{t === a ? 'Preneurs' : 'Défense'}</TableBadge>}
            points={r.score[t]}
          />
        ))}
      </ResultsPanel>
    </TableResults>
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

/** The next deal: « Continuer » (or ready), who is ready, the seconds left (the server's time). */
function Next({ next, me, name, onNext }: { next: NextDeal; me: string; name: Name; onNext: () => void }) {
  const ready = new Set(next.ready),
    mine = !!me && next.waiting.includes(me),
    skew = useClockSkew();
  return (
    <div className="co-next">
      {mine &&
        (ready.has(me) ? (
          <Button done>Prêt ✓</Button>
        ) : (
          <Button size="big" data-action="co-next" onClick={onNext}>
            Continuer
          </Button>
        ))}
      <Stack as="ul" dir="row" wrap gap={2} justify="center" className="co-ready">
        {next.waiting.map(s => (
          <li key={s}>
            <Badge tone="custom" className={cls('co-ready-who', ready.has(s) && 'is-ready')}>
              {`${name(s)}${ready.has(s) ? ' ✓' : ''}`}
            </Badge>
          </li>
        ))}
      </Stack>
      <Note align="center">
        {next.waiting.length
          ? 'La donne suivante part quand tous ont cliqué « Continuer », ou'
          : 'La donne suivante part'}
        {' dans '}
        <b>
          <Countdown deadline={next.at} skew={skew} format="seconds" unit={false} data-countdown={next.at} />
        </b>
        {' s.'}
      </Note>
    </div>
  );
}
