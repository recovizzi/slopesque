// The card table (openspec: card-games) instead of the game area: the game the host chose — before its first deal the
// seats (PreDeal), then its own table, from its entry in the games' registry (games.ts) — drawn from the server's views
// one after the other with their animations (useCardsQueue), the announcements over the table, the rules. A refused move's reason is the store's Toast (fail: 3 s, opaque, above my
// side of the table, which CardTable marks `data-toast-floor`). The server deals, checks every move, makes the
// robots play, and only ever sends me my own hand.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { cardGameOf, type CardGameKey, type CardSeatView } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { openVote } from '../../lib/message-data';
import { TrumpArtContext } from './faces';
import type { CardTableProps } from './game';
import { CARD_UI, cardGame } from './games';
import { picturesOf, useTableLook } from './look';
import { joinSeats, seatWho, waitNote, type TableActions } from './model';
import { PreDeal } from './PreDeal';
import { roundOf } from './steps';
import { SeatWaitContext } from './TablePieces';
import { useCardsQueue } from './useCardsQueue';
import { useInRoom } from '../../app/session';

/** The table of `game` (its round on the table), or `none`: no round of it yet. */
function GameTable<K extends CardGameKey>({
  game,
  none,
  ...p
}: Omit<CardTableProps<K>, 'view'> & { game: K; none: ReactNode }) {
  const view = p.c.game === game ? roundOf(p.c, game) : null,
    { Table } = cardGame(game);
  return view ? <Table {...p} view={view} /> : none;
}

export function CardsStage() {
  const room = useInRoom(),
    me = useStore(s => s.account)!.id;
  const box = useRef<HTMLDivElement>(null),
    { c, showLast, announce, queues } = useCardsQueue(box, me);
  const [rules, setRules] = useState(false),
    [full, setFull] = useState(false),
    [wonView, setWonView] = useState<string | null>(null);
  const want = cardGameOf(room.activity); // the game the host chose (the table may still hold the other)

  const members = useMemo(() => new Map(room.members.map(m => [m.id, m])), [room.members]);
  const who = useMemo(() => seatWho(c.seats, members, me), [c.seats, members, me]);
  const mySeat = c.seats.find(s => s.player === me)?.id ?? '',
    host = room.host === me;
  const voting = !!openVote(room.chat.messages);
  const late = c.late && c.late.seat !== mySeat ? { seat: c.late.seat, secs: c.late.seconds, vote: voting } : null;
  // my wait for a seat: the bar of every table says it, « Ne plus attendre » (table:leave)
  const dealt = c.game === want && !!c[want],
    note = waitNote(c, me, dealt, CARD_UI[c.game].round),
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

  const noWaiting = !!CARD_UI[want].noWaiting;
  const table = (
    <GameTable
      game={want}
      c={c}
      seat={mySeat}
      me={me}
      host={host}
      who={who}
      members={members}
      late={late}
      join={(seats: CardSeatView[] = c.seats) => joinSeats(seats, me, who, full, !noWaiting)}
      showLast={showLast}
      wonView={wonView}
      queue={queues[want]}
      act={act}
      none={<PreDeal game={want} c={c} seated={!!mySeat} me={me} host={host} who={who} full={full} act={act} />}
    />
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
  const { Rules: R } = cardGame(game);
  return <R onClose={onClose} />;
}
