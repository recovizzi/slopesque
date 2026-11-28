// Before the first deal of the game the host chose (any card game): the seats taken, take one or leave it; robots play
// the free seats; the host deals when the players are seated.
import type { CardGameKey, CardsView } from '@slopesque/shared';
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
  host: boolean;
  who: WhoOf;
  /** I tried to join a full table (the error, on the button). */
  full: boolean;
  act: TableActions;
}

export function PreDeal({ game, c, seated, host, who, full, act }: PreDealProps) {
  const n = c.settings[game] ?? 2,
    seats = c.game === game ? c.seats : [],
    free = seats.filter(st => !st.user).length;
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
            label={free || !seats.length ? 'Prendre une place' : `Table complète (${n}/${n})`}
            full={full}
            onJoin={act.join}
          />
        )}
      </div>
    </div>
  );
}
