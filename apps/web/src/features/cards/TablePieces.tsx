// Three pieces of the card table that every game wrote again (openspec ui-library: they stay in features/cards/, the
// common table, until another feature needs them):
// - LeaveTableButton: « Quitter la table » (`data-action="table-leave"`). `when` — `playing` (the default: an icon
//   button of the table's header, right after the rules' ⓘ, `.cg-leave`; its tooltip says what happens — a robot
//   plays my hand —, `tip` to say it otherwise: the Hold'em's chips) or `before` (before the first deal, in my seat's
//   bar instead of « Prendre une place »: a full-size button, no tooltip);
// - WatchBar: watching (`.cg-watch`): why (`text`, a `Note`), then « Prendre une place » (`label`; `icon`: the users'
//   icon before it; `full`: the table is full, the button says so in red, `.cg-join.is-error`, and `aria-invalid`) —
//   or other controls in its place (`children`: my seat's « Quitter la table » before the deal); while I wait for a
//   seat (SeatWaitContext, given by CardsStage), what the wait is and « Ne plus attendre » (`data-action="table-unwait"`)
//   in place of the button, whatever the game's table; JoinBar: the WatchBar of a game being played, its button
//   and its words from the seats I could take (JoinSeats), the game saying why;
// - TableCard: a card played on the table (`.pcard.on-table`, `data-card`: the flights find it by its id), its face
//   as `children`, `className` for the game's own marks (`hd-card is-best`); `plain`: a card shown again off the
//   felt (`.pcard` only, no flight finds it).
import { createContext, useContext, type ReactNode } from 'react';
import { Button, cls, IconButton, Note } from '../../design';
import { joinLabel, type JoinSeats } from './model';

/** My wait for a seat (openspec: fix-seating-order): what it is (model.ts, waitNote), and how to stop waiting; null:
 *  I'm not waiting. */
export const SeatWaitContext = createContext<{ note: string; onCancel: () => void } | null>(null);

interface LeaveTableButtonProps {
  onLeave: () => void;
  when?: 'playing' | 'before';
  /** While playing: what leaving does, in the tooltip after « Quitter la table — ». */
  tip?: string;
}

const LEAVE = 'Quitter la table';

export function LeaveTableButton({
  onLeave,
  when = 'playing',
  tip = 'un robot joue ta main à ta place',
}: LeaveTableButtonProps) {
  if (when === 'before')
    return (
      <Button variant="ghost" data-action="table-leave" onClick={onLeave}>
        {LEAVE}
      </Button>
    );
  return (
    <IconButton
      icon="leave"
      label={LEAVE}
      title={`${LEAVE} — ${tip}`}
      size="sm"
      className="cg-leave"
      data-action="table-leave"
      onClick={onLeave}
    />
  );
}

interface WatchBarProps {
  text?: ReactNode;
  label?: ReactNode;
  icon?: boolean;
  full?: boolean;
  onJoin?: () => void;
  children?: ReactNode;
}

export function WatchBar({ text, label = 'Prendre une place', icon, full, onJoin, children }: WatchBarProps) {
  const wait = useContext(SeatWaitContext);
  if (wait && !children)
    return (
      <div className="cg-watch" data-waiting="">
        <Note className="cg-watch-text">{wait.note}</Note>
        <Button variant="ghost" data-action="table-unwait" onClick={wait.onCancel}>
          Ne plus attendre
        </Button>
      </div>
    );
  return (
    <div className="cg-watch">
      {text && <Note className="cg-watch-text">{text}</Note>}
      {children ?? (
        <Button
          className={cls('cg-join', full && 'is-error')}
          icon={icon ? 'users' : undefined}
          data-action="table-join"
          aria-invalid={full || undefined}
          onClick={onJoin}
        >
          {label}
        </Button>
      )}
    </div>
  );
}

interface TableCardProps {
  id: string;
  className?: string;
  plain?: boolean;
  children: ReactNode;
}

/** Watching a game being played: why, then the seat I'd take (joinLabel: mine back, a robot's, wait for one; a full
 *  table said on the button). */
export const JoinBar = ({ seats, why, onJoin }: { seats: JoinSeats; why: string; onJoin: () => void }) => (
  <WatchBar text={`Tu regardes la partie. ${why}`} label={joinLabel(seats)} icon full={seats.full} onJoin={onJoin} />
);

export const TableCard = ({ id, className, plain, children }: TableCardProps) => (
  <span className={cls('pcard', !plain && 'on-table', className)} data-card={plain ? undefined : id}>
    {children}
  </span>
);
