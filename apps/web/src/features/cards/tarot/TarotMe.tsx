// My side of the Tarot's table: my hand in a fan (in the bids, to look at; for the écart, what can go — no King, no
// bout —, a card chosen going to the pile of my écart at its left; in play, the legal cards, the others greyed; the
// chien just taken glows), my trumps and bouts in a pill at its top left (under the felt, for the whole deal: out of the
// actions' way), then what I can do now: bid (the contracts as cards: TarotBid.tsx), call a King (at 5), make the
// écart (TarotEcart.tsx), announce a chelem or show a poignée (TarotAnnounces.tsx), play. Watching: take a robot's
// seat. Leaving the table: in its header.
import { useRef } from 'react';
import { Tarot as TA } from '@slopesque/engines';
import { Button, cls } from '../../../design';
import { ecartCard, tarotHandCard } from '../dom';
import { Hand, useKeyed } from '../Hand';
import { plural, type TableActions } from '../model';
import { TableBadge } from '../SeatPill';
import { WatchBar } from '../TablePieces';
import { handState, pick, trumpCount } from './model';
import { CallCards, ChelemButton, HandfulButton } from './TarotAnnounces';
import { TarotBidBar } from './TarotBid';
import { TarotCard } from './TarotCard';
import { EcartPile, useFlight } from './TarotEcart';

type Tarot = TA.Tarot;
const NONE: readonly string[] = [];

export function TarotMe({
  t,
  me,
  name,
  act,
  picked = NONE,
}: {
  t: Tarot;
  me: string;
  /** A seat's name (« Toi » for mine). */
  name: (seat: string) => string;
  act: TableActions;
  /** The cards chosen at first (the ?kit page: an écart begun). */
  picked?: readonly string[];
}) {
  const [chosen, choose] = useKeyed<ReadonlySet<string>>(`${t.deal}:${t.phase}`, new Set(picked)),
    box = useRef<HTMLDivElement>(null),
    fly = useFlight(box);
  const mine = t.hands[me] ?? [],
    { ok, active } = handState(t, me),
    chien = new Set(t.phase === 'dog' ? t.chien.map(cd => cd.id) : []),
    ecart = t.phase === 'dog' && t.taker === me,
    { trumps, bouts } = trumpCount(mine);
  const onPick = (id: string) => {
    // a card chosen, then clicked again: played; in the écart, to the pile and back
    const r = pick(t, me, chosen, id);
    if (!r) return;
    if ('play' in r) return act.send('cards:play', { cards: [r.play] });
    if (ecart)
      if (r.chosen.has(id)) fly(tarotHandCard(id), ecartCard(id), true);
      else fly(ecartCard(id), tarotHandCard(id), false);
    choose(r.chosen);
  };
  return (
    <>
      <div className={cls('tarot-hand', ecart && 'has-ecart')} ref={box}>
        <TableBadge
          kind="trumps"
          className="tarot-trumps"
          title="Atouts et Excuse dans ta main ; bouts : le 1, le 21, l'Excuse"
        >
          {`Atouts ${trumps} · ${plural(bouts, 'bout')}`}
        </TableBadge>
        {ecart && (
          <EcartPile
            cards={[...chosen].flatMap(id => mine.filter(cd => cd.id === id))}
            size={TA.ecartSize(t)}
            onBack={onPick}
          />
        )}
        <Hand
          cards={mine
            .filter(cd => !(ecart && chosen.has(cd.id)))
            .map(cd => ({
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
        <TarotBidBar t={t} me={me} bouts={bouts} name={name} act={act} />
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
      <CallCards
        cards={TA.callable(t)}
        hand={mine}
        players={t.seats.length}
        onCall={card => act.send('tarot:call', { card })}
      />
    );
  if (t.phase === 'dog' && t.taker === me) {
    // the count is on the pile of my écart (TarotEcart.tsx), the rule under the felt
    const n = mine.filter(cd => chosen.has(cd.id)).length;
    return (
      <div className="cg-actions">
        <span className="cg-hint" />
        <Button
          data-action="tarot-ecart"
          disabled={n !== TA.ecartSize(t)}
          onClick={() => act.send('tarot:discard', { cards: [...chosen] })}
        >
          Faire l'écart
        </Button>
      </div>
    );
  }
  const sel = mine.find(cd => chosen.has(cd.id)),
    play = t.phase === 'play';
  const announces = [
    ...(play && t.taker === me && !t.chelem && !(t.started ?? []).length && !t.trick.length
      ? [<ChelemButton key="chelem" onAnnounce={() => act.send('tarot:chelem')} />]
      : []),
    ...(play && myTurn
      ? TA.handfulLevels(t, me).map(lv => (
          <HandfulButton
            key={lv}
            hand={mine}
            players={t.seats.length}
            level={lv}
            onShow={() => act.send('tarot:handful', { level: lv })}
          />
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
