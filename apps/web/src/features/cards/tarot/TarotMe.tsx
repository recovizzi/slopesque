// My side of the Tarot's table: my hand in a fan (in the bids, to look at; for the écart, what can go — no King, no
// bout — chosen; in play, the legal cards, the others greyed; the chien just taken glows), my trumps and bouts in a
// pill at its top left (under the felt, for the whole deal: out of the actions' way), then what I can do now: bid (the
// contracts as cards: TarotBid.tsx), call a King (at 5), make the écart, announce a chelem or show a poignée, play.
// Watching: take a robot's seat. Leaving the table: in its header.
import { Tarot as TA } from '@slopesque/engines';
import { Button, Pressable } from '../../../design';
import { Hand, useSelection } from '../Hand';
import { plural, type TableActions } from '../model';
import { TableBadge } from '../SeatPill';
import { WatchBar } from '../TablePieces';
import { handState, pick, trumpCount } from './model';
import { TarotBidBar } from './TarotBid';
import { TarotCard } from './TarotCard';

type Tarot = TA.Tarot;
const { HANDFUL_NAMES, HANDFUL_POINTS } = TA;

export function TarotMe({
  t,
  me,
  name,
  act,
  bidLayout,
}: {
  t: Tarot;
  me: string;
  /** A seat's name (« Toi » for mine). */
  name: (seat: string) => string;
  act: TableActions;
  /** The contracts' cards: compact (the table's) or full (the ?kit page compares them). */
  bidLayout?: 'full' | 'compact';
}) {
  const [chosen, choose] = useSelection(`${t.deal}:${t.phase}`);
  const mine = t.hands[me] ?? [],
    { ok, active } = handState(t, me),
    chien = new Set(t.phase === 'dog' ? t.chien.map(cd => cd.id) : []),
    { trumps, bouts } = trumpCount(mine);
  const onPick = (id: string) => {
    // a card chosen, then clicked again: played
    const r = pick(t, me, chosen, id);
    if (!r) return;
    if ('play' in r) act.send('cards:play', { cards: [r.play] });
    else choose(r.chosen);
  };
  return (
    <>
      <div className="tarot-hand">
        <TableBadge
          kind="trumps"
          className="tarot-trumps"
          title="Atouts et Excuse dans ta main ; bouts : le 1, le 21, l'Excuse"
        >
          {`Atouts ${trumps} · ${plural(bouts, 'bout')}`}
        </TableBadge>
        <Hand
          cards={mine.map(cd => ({
            id: cd.id,
            face: <TarotCard card={cd} />,
            selected: chosen.has(cd.id),
            off: active && !ok.has(cd.id),
            fresh: chien.has(cd.id),
          }))}
          onPick={onPick}
        />
      </div>
      {t.phase === 'bid' ? (
        <TarotBidBar t={t} me={me} bouts={bouts} name={name} act={act} layout={bidLayout} />
      ) : (
        <TarotActions t={t} me={me} chosen={chosen} act={act} />
      )}
    </>
  );
}

function TarotActions({
  t,
  me,
  chosen,
  act,
}: {
  t: Tarot;
  me: string;
  chosen: ReadonlySet<string>;
  act: TableActions;
}) {
  const mine = t.hands[me] ?? [],
    myTurn = t.turn === me;
  if (t.phase === 'call' && t.taker === me)
    return (
      <div className="cg-actions call">
        <span className="cg-hint">Appelle :</span>
        {TA.callable(t).map(cd => (
          <Pressable
            key={cd.id}
            className="call-card"
            data-action="tarot-call"
            data-v={cd.id}
            title={`Appeler ${TA.cardName(cd)}${mine.some(x => x.id === cd.id) ? ' (le tien : tu joues seul)' : ''}`}
            onClick={() => act.send('tarot:call', { card: cd.id })}
          >
            <TarotCard card={cd} className="small" />
          </Pressable>
        ))}
      </div>
    );
  if (t.phase === 'dog' && t.taker === me) {
    const n = mine.filter(cd => chosen.has(cd.id)).length,
      k = TA.ecartSize(t);
    return (
      <div className="cg-actions">
        <span className="cg-hint" title="Ni Roi ni bout ; un atout seulement si tu n'as pas le choix">
          {`Écart : ${n} / ${k}`}
        </span>
        <Button
          data-action="tarot-ecart"
          disabled={n !== k}
          onClick={() => act.send('tarot:discard', { cards: [...chosen] })}
        >
          Faire l'écart
        </Button>
      </div>
    );
  }
  const sel = mine.find(cd => chosen.has(cd.id)),
    play = t.phase === 'play',
    sizes = TA.handfulSizes(t.seats.length);
  const announces = [
    ...(play && t.taker === me && !t.chelem && !(t.started ?? []).length && !t.trick.length
      ? [
          <Button
            key="chelem"
            variant="ghost"
            size="sm"
            data-action="tarot-chelem"
            title="Tous les plis : +400 réussi, −200 manqué ; tu entames"
            onClick={() => act.send('tarot:chelem')}
          >
            Annoncer un chelem
          </Button>,
        ]
      : []),
    ...(play && myTurn
      ? TA.handfulLevels(t, me).map(lv => (
          <Button
            key={lv}
            variant="ghost"
            size="sm"
            data-action="tarot-handful"
            data-v={lv}
            title={`Montrer ${sizes[lv - 1]} atouts : ${HANDFUL_POINTS[lv - 1]} points pour le camp qui gagne la donne`}
            onClick={() => act.send('tarot:handful', { level: lv })}
          >
            {`Montrer une ${HANDFUL_NAMES[lv - 1]} (${sizes[lv - 1]})`}
          </Button>
        ))
      : []),
  ];
  return (
    <div className="cg-actions">
      {announces.length > 0 && <span className="tarot-announces">{announces}</span>}
      <span className="cg-hint">
        {!play ? '' : myTurn ? (sel ? `Jouer ${TA.cardName(sel)} ?` : 'Choisis une carte') : 'Attends ton tour…'}
      </span>
      <Button
        data-action="cards-play"
        disabled={!(play && myTurn && sel)}
        onClick={() => act.send('cards:play', { cards: [...chosen] })}
      >
        Jouer
      </Button>
    </div>
  );
}

/** Watching: the Tarot is played at its number of seats (robots on the free ones): take a robot's seat. */
export function TarotWatch({ seats, act }: { seats: number; act: TableActions }) {
  return (
    <WatchBar
      text={`Tu regardes la partie : le Tarot se joue à ${seats} (des robots complètent les places libres). Prends la place d'un robot : sa main et ses points deviennent les tiens.`}
      onJoin={act.join}
    />
  );
}
