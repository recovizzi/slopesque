// Before the first deal of the game the host chose (any card game): the seats taken, take one (« Reprendre ma place »
// when the seat I'd take is the last I held) or leave it; robots play the free seats; a table full of players gets one
// more seat at once up to the game's largest size, then « Attendre une place » (never at the Hold'em: « Table
// complète »); the host deals when the players are seated.
import { Table } from '@slopesque/engines';
import { CARD_PLAYERS, type CardGameKey, type CardsView } from '@slopesque/shared';
import { Button } from '../../design';
import { plural, preDealTitle, type TableActions, type WhoOf } from './model';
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

export function PreDeal({ game, c, seated, me, host, who, full, act }: PreDealProps) {
  const n = c.settings[game] ?? 2,
    seats = c.game === game ? c.seats : [],
    free = seats.filter(st => !st.user).length,
    mine = Table.seatFor(seats, me)?.held === me,
    // no robot's seat: one added at once up to the game's largest size, then I wait (never at the Hold'em)
    grows = seats.length < Math.max(...CARD_PLAYERS[game]);
  return (
    <div className="cards-game">
      <TableHead
        title={preDealTitle(game, c.settings)}
        info="Avant la donne : prends une place ; des robots jouent les places libres."
      />
      <div className="cg-table">
        <Seats n={seats.length}>
          {seats.map(st => (
            <SeatPill key={st.id} p={who(st.id)} />
          ))}
        </Seats>
        <div className="cg-pile">
          {host && (
            <Button size="big" data-action="cards-deal" onClick={() => act.send('cards:deal')}>
              Distribuer
            </Button>
          )}
        </div>
        <p className="cg-pile-text">
          {`${plural(seats.length - free, 'joueur')} sur ${plural(n, 'place')}${host ? '' : " · l'hôte distribue"}`}
        </p>
      </div>
      <div className="cg-me" data-toast-floor="">
        {seated ? (
          <WatchBar>
            <LeaveTableButton when="before" onLeave={() => act.send('table:leave')} />
          </WatchBar>
        ) : (
          <WatchBar
            label={
              free || !seats.length || (grows && game !== 'holdem')
                ? mine
                  ? 'Reprendre ma place'
                  : 'Prendre une place'
                : game === 'holdem'
                  ? `Table complète (${n}/${n})`
                  : 'Attendre une place'
            }
            full={full}
            onJoin={act.join}
          />
        )}
      </div>
    </div>
  );
}
