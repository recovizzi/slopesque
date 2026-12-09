// Partie, for the players who aren't the host: each setting on its line — what it is (and does) on the left, the
// host's choice on the right — read only; a long choice goes on its own line. The activity's own lines, and what
// follows them, are its entry's (app/activities.ts).
import { ACTIVITY_NAMES } from '@slopesque/shared';
import { ACTIVITIES } from '../activities';
import type { InfoRow } from '../activity';
import { Avatar, Badge, Note } from '../../design';
import { useInRoom } from '../session';

export function GameInfo() {
  const room = useInRoom(),
    act = ACTIVITIES[room.activity.activity],
    { Info } = act.partie,
    host = room.members.find(m => m.id === room.host);
  const rows: InfoRow[] = [['Activité', act.partie.help, ACTIVITY_NAMES[act.key]], ...act.partie.rows(room)];
  return (
    <>
      <div className="ro-head">
        <span className="ro-who">Réglé par l'hôte</span>
        {host && (
          <span className="ro-host">
            <Avatar name={host.name} hue={host.hue} photo={host.photo} size="sm" />
            {host.name}
          </span>
        )}
      </div>
      <ul className="ro-settings">
        {rows.map(([label, help, value]) => (
          <li key={label} className={typeof value !== 'string' || value.length > 16 ? 'is-long' : ''}>
            <span className="ro-label">{label}</span>
            <Badge tone="soft" className="ro-value">
              {value}
            </Badge>
            <small className="ro-help">{help}</small>
          </li>
        ))}
      </ul>
      {Info && <Info />}
      <Note>Seul l'hôte modifie la partie ; propose une autre activité au vote avec /activity.</Note>
    </>
  );
}
