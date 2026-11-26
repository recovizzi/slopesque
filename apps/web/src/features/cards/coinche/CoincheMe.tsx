// My side of the Coinche's table: the trump of the deal (readable under the table), my hand in a fan (in the bidding
// to look at; in play the legal cards, the others greyed, the trumps marked), leave the table, then what I can do: the
// bidding bar (a value, a trump, pass, coinche, surcoinche) or play the card I chose. Watching: take a robot's seat.
import { Coinche as CO } from '@slopesque/engines';
import { Button, cls, Note } from '../../../design';
import { Hand, useKeyed, useSelection } from '../Hand';
import type { TableActions } from '../model';
import { RoleBadge } from '../SeatPill';
import { CoincheCard, Sign } from './CoincheCard';
import {
  bidReady,
  handState,
  multWord,
  myTeam,
  pick,
  playHint,
  suitTitle,
  trumpOf,
  valueName,
  type BidChoice,
} from './model';

type G = CO.Coinche;
type Name = (seat: string) => string;
const NO_BID: BidChoice = { value: null, suit: null };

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
      <Button
        variant="ghost"
        size="sm"
        className="cg-leave"
        data-action="table-leave"
        title="Un robot joue ta main à ta place"
        onClick={() => act.send('table:leave')}
      >
        Quitter la table
      </Button>
      {g.phase === 'bid' ? (
        <BidBar g={g} me={me} name={name} act={act} />
      ) : (
        <PlayBar g={g} me={me} sel={mine.find(cd => chosen.has(cd.id))} active={active} act={act} />
      )}
    </>
  );
}

/** The bidding: surcoinche or pass when my team is coinched; else a value, a trump, pass, coinche, bid. */
function BidBar({ g, me, name, act }: { g: G; me: string; name: Name; act: TableActions }) {
  const [bid, setBid] = useKeyed(`${g.deal}:${g.turn}`, NO_BID),
    o = g.turn === me ? CO.options(g, me) : null;
  const say = (kind: 'pass' | 'coinche' | 'surcoinche') => act.send('coinche:say', { kind });
  const pass = (
    <Button variant="ghost" data-action="co-pass" onClick={() => say('pass')}>
      Passer
    </Button>
  );
  if (!o)
    return (
      <div className="cg-actions">
        <span className="cg-hint">{g.turn ? `${name(g.turn)} parle…` : ''}</span>
      </div>
    );
  if (g.coincheBy)
    return (
      <div className="cg-actions co-actions">
        <span className="cg-hint">{`${name(g.coincheBy)} coinche ton équipe : surcoincher (×4) ?`}</span>
        {pass}
        <Button variant="danger" data-action="co-surcoinche" disabled={!o.surcoinche} onClick={() => say('surcoinche')}>
          Surcoincher
        </Button>
      </div>
    );
  const ready = bidReady(bid, o.values);
  return (
    <>
      <div className="cg-actions co-actions co-values">
        {CO.VALUES.map(x => (
          <Button
            key={x}
            variant="ghost"
            className="xs"
            data-action="co-value"
            data-v={x}
            disabled={!o.values.includes(x)}
            aria-pressed={bid.value === x}
            onClick={() => setBid({ ...bid, value: x })}
          >
            {valueName(x)}
          </Button>
        ))}
      </div>
      <div className="cg-actions co-actions">
        <span className="co-suits">
          {CO.TRUMPS.map(x => (
            <Button
              key={x}
              variant="ghost"
              className={cls('co-suit-btn', !CO.isSuit(x) && 'co-word')}
              data-action="co-suit"
              data-v={x}
              aria-pressed={bid.suit === x}
              title={suitTitle(x)}
              onClick={() => setBid({ ...bid, suit: x })}
            >
              {CO.isSuit(x) ? <Sign suit={x} /> : x === 'SA' ? 'Sans atout' : 'Tout atout'}
            </Button>
          ))}
        </span>
        {pass}
        {o.coinche && (
          <Button
            variant="danger"
            data-action="co-coinche"
            title="L'annonce adverse compte double ; les enchères s'arrêtent"
            onClick={() => say('coinche')}
          >
            Coincher
          </Button>
        )}
        <Button
          data-action="co-bid"
          disabled={!ready}
          onClick={() => ready && act.send('coinche:say', { kind: 'bid', value: bid.value!, suit: bid.suit! })}
        >
          {ready ? (
            <>
              {`Annoncer ${valueName(bid.value!)} `}
              <Sign suit={bid.suit!} />
            </>
          ) : (
            'Choisis une valeur et un atout'
          )}
        </Button>
      </div>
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
        <RoleBadge className={cls('co-team', ours ? 'us' : 'them')}>
          {ours ? 'Nous prenons' : 'Nous défendons'}
        </RoleBadge>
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
    <div className="cg-watch">
      <Note>
        Tu regardes la partie : la Coinche se joue à 4, deux contre deux (des robots complètent les places libres).
        Prends la place d'un robot : sa main et les points de son équipe deviennent les tiens.
      </Note>
      <Button className="cg-join" data-action="table-join" onClick={act.join}>
        Prendre une place
      </Button>
    </div>
  );
}
