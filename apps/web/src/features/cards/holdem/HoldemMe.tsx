// My side of the Hold'em's table: my two cards (the crown on the biggest bank), my bank, the button and the blinds,
// what I won or my hand named, my chips in piles by colour (clicked on my turn: they go to my bet); the betting bar
// (fold, check or call, all-in — the buttons say the amounts — the sizes of a raise, my clicked chips bet or cleared);
// leave the table. Watching: take a seat (mine back, a robot's).
import type { CSSProperties } from 'react';
import { Holdem as H } from '@slopesque/engines';
import { Button, cls, Note, Pressable } from '../../../design';
import type { JoinSeats, Seated, TableActions } from '../model';
import { ChipPile, Crown } from './Chips';
import { HoleCards, Position } from './HoldemSeats';
import {
  addChip,
  allinApart,
  bank,
  callLabel,
  fmt,
  handShown,
  holding,
  holeLooks,
  joinText,
  pendingMove,
  presetChips,
  sizes,
  sum,
  waitWhy,
} from './model';

type G = H.Holdem;

export interface HoldemMeProps {
  g: G;
  me: string;
  p: Seated;
  crown: boolean;
  pay: boolean;
  fresh: ReadonlySet<string>;
  /** The chips I clicked, not yet bet. */
  pending: number[];
  setPending: (chips: number[]) => void;
  act: TableActions;
}

export function HoldemMe({ g, me, p, crown, pay, fresh, pending, setPending, act }: HoldemMeProps) {
  const myTurn = !!H.options(g, me),
    out = g.out.includes(me),
    folded = g.folded.includes(me),
    won = pay ? 0 : (g.result?.won[me] ?? 0),
    hand = handShown(g, me, pay),
    more = myTurn ? sum(pending) : 0;
  return (
    <>
      <div
        className={cls('hd-me', g.turn === me && 'is-turn', (folded || out) && 'is-out')}
        data-seat={me}
        style={{ '--c': p.color } as CSSProperties}
      >
        <div className="hd-hole">
          {crown && <Crown />}
          {g.inHand.includes(me) && !folded ? (
            <HoleCards seat={me} holes={holeLooks(g, me, pay, fresh)} big />
          ) : (
            <span className="hd-none">—</span>
          )}
        </div>
        <div className="hd-mine">
          <div className="hd-mine-top">
            <span className="hd-stack big" title="Ta banque">
              {fmt(bank(g, me, pay) - more)}
            </span>
            {!g.over && (
              <Position dealer={me === g.button} blind={me === g.sbSeat ? 'PB' : me === g.bbSeat ? 'GB' : null} />
            )}
            {won > 0 && <span className="hd-won">{`+${fmt(won)}`}</span>}
            {hand && <small className="hd-hand">{hand}</small>}
          </div>
          {!out && (
            <Rack
              g={g}
              me={me}
              pay={pay}
              mine={myTurn}
              pending={pending}
              onChip={v => setPending(addChip(pending, v, g.stacks[me] ?? 0))}
            />
          )}
        </div>
      </div>
      {!g.over && <BetBar g={g} me={me} pending={pending} setPending={setPending} act={act} />}
      <Button
        variant="ghost"
        size="sm"
        className="cg-leave"
        data-action="table-leave"
        title="Un robot joue ta place à ta place, avec tes jetons ; ta place à la fin reste la tienne"
        onClick={() => act.send('table:leave')}
      >
        Quitter la table
      </Button>
    </>
  );
}

/** My chips in piles by colour: clicked, a chip goes to my bet (while it's my turn, up to my bank). */
function Rack(props: {
  g: G;
  me: string;
  pay: boolean;
  mine: boolean;
  pending: number[];
  onChip: (v: number) => void;
}) {
  const { g, me, pay, mine, pending, onChip } = props,
    more = mine ? sum(pending) : 0,
    room = mine ? (g.stacks[me] ?? 0) - more : 0;
  return (
    <div
      className={cls('hd-rack', mine && 'is-active')}
      title={mine ? "Clique un jeton pour l'ajouter à ta mise" : 'Ta banque'}
    >
      {H.rackOf(bank(g, me, pay) - more).map(([v, n]) =>
        mine ? (
          <Pressable
            key={v}
            className="hd-rack-pile"
            data-action="holdem-chip"
            data-v={v}
            disabled={v > room}
            aria-label={`Miser un jeton de ${fmt(v)}`}
            onClick={() => onChip(v)}
          >
            <ChipPile v={v} n={n} max={10} />
          </Pressable>
        ) : (
          <span key={v} className="hd-rack-pile">
            <ChipPile v={v} n={n} max={10} />
          </span>
        ),
      )}
    </div>
  );
}

/** The betting bar: fold, check or call (the amount), all-in; the sizes; my clicked chips confirmed (or cleared). */
function BetBar(props: { g: G; me: string; pending: number[]; setPending: (c: number[]) => void; act: TableActions }) {
  const { g, me, pending, setPending, act } = props,
    o = H.options(g, me),
    mine = holding(g, me);
  const hold = mine && (
    <span className="hd-holding" title="Ta meilleure combinaison avec les cartes communes">
      {'Tu as : '}
      <b>{mine}</b>
    </span>
  );
  if (!o)
    return (
      <div className="cg-actions hd-actions">
        {hold}
        <span className="cg-hint">{waitWhy(g, me)}</span>
      </div>
    );
  const more = sum(pending),
    z = sizes(g, me),
    bet = g.bets[me] ?? 0,
    stack = g.stacks[me] ?? 0,
    p = pendingMove(g, me, more);
  const send = (move: H.Move) => act.send('holdem:act', move);
  const preset = (label: string, to: number) => (
    <Button
      variant="ghost"
      className="xs"
      data-action="holdem-pend"
      data-v={to - bet}
      aria-pressed={to - bet === more || undefined}
      onClick={() => setPending(presetChips(to - bet, stack))}
    >
      {label}
    </Button>
  );
  return (
    <>
      <div className="cg-actions hd-actions is-mine">
        {hold}
        <Button
          variant="ghost"
          data-action="holdem-fold"
          title={o.check ? 'Tu peux parler sans rien payer' : undefined}
          onClick={() => send({ act: 'fold' })}
        >
          Se coucher
        </Button>
        <Button
          data-action={o.check ? 'holdem-check' : 'holdem-call'}
          onClick={() => send({ act: o.check ? 'check' : 'call' })}
        >
          {callLabel(o, stack)}
        </Button>
        {allinApart(g, me, o) && (
          <Button variant="danger" data-action="holdem-allin" onClick={() => send({ act: 'allin' })}>
            {`Tapis ${fmt(o.allin)}`}
          </Button>
        )}
      </div>
      <div className="cg-actions hd-actions hd-bet-bar">
        {z && (
          <span className="hd-sizes">
            {preset('Min', z.min)}
            {preset('½ pot', z.half)}
            {preset('Pot', z.pot)}
          </span>
        )}
        <Button
          variant="ghost"
          className="xs"
          data-action="holdem-clear"
          disabled={!more}
          onClick={() => setPending([])}
        >
          Effacer
        </Button>
        <Button className="hd-go" data-action="holdem-bet" disabled={!p.move} onClick={() => p.move && send(p.move)}>
          {p.label}
        </Button>
      </div>
    </>
  );
}

/** Watching: take a seat still in the game (mine back, a robot's), with its chips; a full table: said on the button. */
export function HoldemWatch({ seats, act }: { seats: JoinSeats; act: TableActions }) {
  const { label, why } = joinText(seats);
  return (
    <div className="cg-watch">
      <Note>{`Tu regardes la partie. ${why}`}</Note>
      <Button
        className={cls('cg-join', seats.full && 'is-error')}
        icon="users"
        data-action="table-join"
        aria-invalid={seats.full || undefined}
        onClick={act.join}
      >
        {label}
      </Button>
    </div>
  );
}
