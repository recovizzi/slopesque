// The card table (openspec: card-games) instead of the game area: the game the host chose — before its first deal the
// seats (PreDeal), then the Trou du cul (tdc/), the Tarot (tarot/), the Texas Hold'em (holdem/) or the Coinche
// (coinche/) — drawn from the server's views one after the other with their animations (useCardsQueue), the
// announcements over the table, the rules. A refused move's reason is the store's Toast (fail: 3 s, opaque, above my
// side of the table, which CardTable marks `data-toast-floor`). The server deals, checks every move, makes the
// robots play, and only ever sends me my own hand.
import { useMemo, useRef, useState } from 'react';
import { cardGameOf, type CardGameKey } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { CoincheRules } from './coinche/CoincheRules';
import { CoincheTable } from './coinche/CoincheTable';
import { openVote } from '../../lib/message-data';
import { nextDeal } from './coinche/model';
import { TrumpArtContext } from './faces';
import { HoldemRules } from './holdem/HoldemRules';
import { HoldemTable } from './holdem/HoldemTable';
import { picturesOf, useTableLook } from './look';
import { joinSeats, paidWho, seatWho, waitNote, type TableActions } from './model';
import { PreDeal } from './PreDeal';
import { SeatWaitContext } from './TablePieces';
import { TarotRules } from './tarot/TarotRules';
import { TarotTable } from './tarot/TarotTable';
import { TdcRules } from './tdc/TdcRules';
import { TdcTable } from './tdc/TdcTable';
import { useCardsQueue } from './useCardsQueue';
import { useInRoom } from '../../app/session';

export function CardsStage() {
  const room = useInRoom(),
    me = useStore(s => s.account)!.id;
  const box = useRef<HTMLDivElement>(null),
    { c, showLast, announce, countFor, pay, fresh } = useCardsQueue(box, me);
  const [rules, setRules] = useState(false),
    [full, setFull] = useState(false),
    [wonView, setWonView] = useState<string | null>(null);
  const want = cardGameOf(room.activity); // the game the host chose (the table may still hold the other)
  const t = c.game === 'tdc' && want === 'tdc' ? c.tdc : null,
    tarot = c.game === 'tarot' && want === 'tarot' ? c.tarot : null,
    holdem = c.game === 'holdem' && want === 'holdem' ? c.holdem : null,
    coinche = c.game === 'coinche' && want === 'coinche' ? c.coinche : null;

  const members = useMemo(() => new Map(room.members.map(m => [m.id, m])), [room.members]);
  const who = useMemo(() => seatWho(c.seats, members, me), [c.seats, members, me]);
  const mySeat = c.seats.find(s => s.player === me)?.id ?? '',
    host = room.host === me;
  const voting = !!openVote(room.chat.messages);
  const late = c.late && c.late.seat !== mySeat ? { seat: c.late.seat, secs: c.late.seconds, vote: voting } : null;
  // my wait for a seat: the bar of every table says it, « Ne plus attendre » (table:leave)
  const note = waitNote(c, me, !!(t || tarot || holdem || coinche)),
    wait = useMemo(
      () =>
        note
          ? {
              note,
              onCancel: () => void request('table:leave').then(r => !r.ok && useStore.getState().fail(r.error ?? '')),
            }
          : null,
      [note],
    );
  const look = useTableLook(),
    art = useMemo(() => picturesOf(look.trumps), [look.trumps]); // the same object while unchanged

  const act = useMemo<TableActions>(() => {
    const ack = (r: { ok: boolean; error?: string }) => {
      if (!r.ok) useStore.getState().fail(r.error ?? '');
    };
    const send: TableActions['send'] = (name, ...body) => void request(name, ...body).then(ack);
    return {
      send,
      join: () =>
        void request('table:join').then(r => {
          if (r.ok && r.value === 'full') {
            setFull(true);
            setTimeout(() => setFull(false), 2600);
          } else ack(r);
        }),
      leave: () => send('table:leave'),
      deal: () => send('cards:deal'),
      kick: () => void request('kick:ask', { name: null }).then(ack),
      rules: () => setRules(true),
    };
  }, []);

  const table = t ? (
    <TdcTable
      t={t}
      me={mySeat}
      host={host}
      who={who}
      paid={paidWho(c.paid, members, me, who)}
      late={late}
      seats={joinSeats(c.seats, me, who, full)}
      act={act}
    />
  ) : tarot ? (
    <TarotTable
      t={tarot}
      table={c.seats.map(s => s.id)}
      me={mySeat}
      host={host}
      who={who}
      late={late}
      seats={joinSeats(c.seats, me, who, full)}
      showLast={showLast}
      wonView={wonView}
      showTricks={c.tricksVisible}
      act={act}
    />
  ) : holdem ? (
    <HoldemTable
      g={holdem}
      me={mySeat}
      host={host}
      who={who}
      late={late}
      // the seats still in the game, for a watcher
      seats={joinSeats(
        c.seats.filter(st => !holdem.out.includes(st.id) || holdem.over),
        me,
        who,
        full,
        false, // a game of elimination: nobody waits for a seat
      )}
      fresh={fresh}
      pay={pay}
      act={act}
    />
  ) : coinche ? (
    <CoincheTable
      g={coinche}
      me={mySeat}
      host={host}
      who={who}
      late={late}
      seats={joinSeats(c.seats, me, who, full)}
      showLast={showLast}
      wonView={wonView}
      count={countFor === coinche.deal}
      next={nextDeal(c.next, c.seats)}
      act={act}
    />
  ) : (
    <PreDeal game={want} c={c} seated={!!mySeat} me={me} host={host} who={who} full={full} act={act} />
  );
  const closeRules = () => setRules(false);
  return (
    <div
      className="cards-stage"
      ref={box}
      onMouseOver={e => {
        const w = (e.target as Element).closest<HTMLElement>('[data-won]')?.dataset.won ?? null;
        if (w !== wonView) setWonView(w);
      }}
      onMouseLeave={() => setWonView(null)}
    >
      <TrumpArtContext.Provider value={art}>
        <SeatWaitContext.Provider value={wait}>{table}</SeatWaitContext.Provider>
        {announce && <div className="announce-layer">{announce}</div>}
        {rules && <Rules game={want} onClose={closeRules} />}
      </TrumpArtContext.Provider>
    </div>
  );
}

/** The rules of the game the host chose (design's Modal: closed by its ✕, the backdrop or Escape). */
function Rules({ game, onClose }: { game: CardGameKey; onClose: () => void }) {
  const R = { tdc: TdcRules, tarot: TarotRules, holdem: HoldemRules, coinche: CoincheRules }[game];
  return <R onClose={onClose} />;
}
