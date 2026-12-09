// Before the first deal of the game the host chose (any card game): the seats taken, take one (« Reprendre ma place »
// when the seat I'd take is the last I held) or leave it; robots play the free seats; a table full of players gets one
// more seat at once up to the game's largest size, then « Attendre une place » (never in a game without a wait for a
// seat, the Hold'em's: « Table complète »); the host deals when the players are seated.
import { Table } from '@slopesque/engines';
import { CARD_GAME_NAMES, CARD_PLAYERS, type CardGameKey, type CardsView } from '@slopesque/shared';
import { Button } from '../../design';
import { CardTable } from './CardTable';
import { cardGame } from './games';
import { plural, type TableActions, type WhoOf } from './model';
import { SeatPill, Seats } from './SeatPill';
import { LeaveTableButton, WatchBar } from './TablePieces';
import { TableHead } from './TableHead';

interface PreDealProps {
  game: CardGameKey;
  c: CardsView;
  /** I have a seat. */
  seated: boolean;
  /** My account: the seat I'd take is mine again (the last I held, nobody seated there since). */
  me: string;
  host: boolean;
  who: WhoOf;
  /** I tried to join a full table (the error, on the button). */
  full: boolean;
  act: TableActions;
}

/** Before the first deal: the game and its number of seats, from the host's settings. */
export const preDealTitle = (game: CardGameKey, settings: CardsView['settings']) =>
  cardGame(game).title?.(settings) ?? `${CARD_GAME_NAMES[game]} à ${settings[game]}`;

export function PreDeal({ game, c, seated, me, host, who, full, act }: PreDealProps) {
  const noWaiting = !!cardGame(game).noWaiting,
    n = c.settings[game] ?? 2,
    seats = c.game === game ? c.seats : [],
    free = seats.filter(st => !st.player).length,
    mine = Table.seatFor(seats, me)?.holder === me,
    // no robot's seat: one added at once up to the game's largest size, then I wait (never without a wait)
    grows = seats.length < Math.max(...CARD_PLAYERS[game]);
  return (
    <CardTable
      head={
        <TableHead
          title={preDealTitle(game, c.settings)}
          info="Avant la donne : prends une place ; des robots jouent les places libres."
        />
      }
      seats={
        <Seats n={seats.length}>
          {seats.map(st => (
            <SeatPill key={st.id} p={who(st.id)} />
          ))}
        </Seats>
      }
      pile={
        host && (
          <Button size="big" data-action="cards-deal" onClick={act.deal}>
            Distribuer
          </Button>
        )
      }
      line={`${plural(seats.length - free, 'joueur')} sur ${plural(n, 'place')}${host ? '' : " · l'hôte distribue"}`}
      me={
        seated ? (
          <WatchBar>
            <LeaveTableButton when="before" onLeave={act.leave} />
          </WatchBar>
        ) : (
          <WatchBar
            label={
              free || !seats.length || (grows && !noWaiting)
                ? mine
                  ? 'Reprendre ma place'
                  : 'Prendre une place'
                : noWaiting
                  ? `Table complète (${n}/${n})`
                  : 'Attendre une place'
            }
            full={full}
            onJoin={act.join}
          />
        )
      }
    />
  );
}
