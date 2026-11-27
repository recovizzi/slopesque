// My side of the Coinche's table: the trump of the deal (readable under the table), my hand in a fan (in the bidding
// to look at; in play the legal cards, the others greyed, the trumps marked), leave the table, then what I can do: the
// bidding bar (CoincheBid.tsx: a value, a trump, pass, coinche, surcoinche) or play the card I chose. Watching: take a robot's seat.
import { Coinche as CO } from '@slopesque/engines';
import { Button } from '../../../design';
import { Hand, useSelection } from '../Hand';
import type { TableActions } from '../model';
import { LeaveTableButton, WatchBar } from '../TablePieces';
import { BidBar } from './CoincheBid';
import { CoincheCard, Sign, TeamBadge } from './CoincheCard';
import { handState, multWord, myTeam, pick, playHint, trumpOf } from './model';

type G = CO.Coinche;
type Name = (seat: string) => string;

/** The trump of the deal and its contract, under the table (once the bidding is over). */
export function TrumpBar({ g, name }: { g: G; name: Name }) {
  const k = g.contract;
  if (!k || g.phase === 'bid') return null;
  const mult = multWord(k.mult);
  return (
    <div className="co-trump" title="L'atout de cette donne">
      {CO.isSuit(k.suit) ? (
        <>
          {'Atout '}
          <Sign suit={k.suit} />
          <b>{CO.TRUMP_NAME[k.suit]}</b>
        </>
      ) : (
        <b>{k.suit === 'SA' ? 'Sans atout' : 'Tout atout'}</b>
      )}
      <span>{`· ${k.value === CO.CAPOT ? 'capot' : k.value} pour ${name(k.by)}${mult ? ` · ${mult}` : ''}`}</span>
    </div>
  );
}

export function CoincheMe({ g, me, name, act }: { g: G; me: string; name: Name; act: TableActions }) {
  const [chosen, choose] = useSelection(`${g.deal}:${g.phase}`),
    { mine, active, ok } = handState(g, me),
    trump = trumpOf(g);
  const onPick = (id: string) => {
    // a card chosen, then clicked again: played
    const r = pick(g, me, chosen, id);
    if (r?.play) act.send('cards:play', { cards: [r.play] });
    else if (r?.chosen) choose(r.chosen);
  };
  return (
    <>
      <Hand
        cards={mine.map(cd => ({
          id: cd.id,
          face: <CoincheCard card={cd} trump={trump} />,
          selected: chosen.has(cd.id),
          off: active && !ok.has(cd.id),
        }))}
        onPick={onPick}
      />
      <LeaveTableButton onLeave={() => act.send('table:leave')} />
      {g.phase === 'bid' ? (
        <BidBar g={g} me={me} name={name} act={act} />
      ) : (
        <PlayBar g={g} me={me} sel={mine.find(cd => chosen.has(cd.id))} active={active} act={act} />
      )}
    </>
  );
}

/** In play: my team takes or defends, my hint, play the card I chose. */
function PlayBar(props: { g: G; me: string; sel: CO.CCard | undefined; active: boolean; act: TableActions }) {
  const { g, me, sel, active, act } = props,
    mine = myTeam(g, me),
    ours = mine !== null && !!g.contract && CO.team(g, g.contract.by) === mine;
  return (
    <div className="cg-actions">
      {mine !== null && g.contract && (
        <TeamBadge side={ours ? 'us' : 'them'}>{ours ? 'Nous prenons' : 'Nous défendons'}</TeamBadge>
      )}
      <span className="cg-hint">{playHint(g, me, sel)}</span>
      <Button
        data-action="cards-play"
        disabled={!(active && sel)}
        onClick={() => sel && act.send('cards:play', { cards: [sel.id] })}
      >
        Jouer
      </Button>
    </div>
  );
}

/** Watching: the Coinche is played at 4; take a robot's seat. */
export function CoincheWatch({ act }: { act: TableActions }) {
  return (
    <WatchBar
      text="Tu regardes la partie : la Coinche se joue à 4, deux contre deux (des robots complètent les places libres). Prends la place d'un robot : sa main et les points de son équipe deviennent les tiens."
      onJoin={act.join}
    />
  );
}
