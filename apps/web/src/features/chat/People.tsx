// The players (the left drawer of the activities without points and of the Chat activity), the host first: their
// photo, presence, social credit (in the Chat activity) and role; the host can hand over the role.
import type { MemberView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Avatar, cls, Icon, IconButton, Note, Presence } from '../../design';
import { CreditBadge } from '../credit/Credit';

export function People({ onGiveHost }: { onGiveHost: (m: MemberView) => void }) {
  const room = useStore(s => s.room)!,
    me = useStore(s => s.account)!.id;
  const list = [...room.members].sort(
    (a, b) => Number(b.id === room.hostId) - Number(a.id === room.hostId) || a.joinedAt - b.joinedAt,
  );
  return (
    <>
      <ol className="people">
        {list.map(p => (
          <li key={p.id} className={cls('person', p.id === me && 'is-me')}>
            <Avatar name={p.name} hue={p.hue} photo={p.photo} />
            <span className="person-name">
              {p.name}
              {p.id === me && (
                <>
                  {' '}
                  <i>(toi)</i>
                </>
              )}
              <Presence state={p.presence} since={p.awaySince} host={p.id === room.hostId} />
            </span>
            {room.activity.activity === 'chat' && <CreditBadge v={p.credit} />}
            <span className="role">
              {p.id === room.hostId ? (
                <>
                  <span className="crown">
                    <Icon name="crown" />
                  </span>
                  hôte
                </>
              ) : p.playing ? (
                'joueur'
              ) : (
                'membre'
              )}
            </span>
            {room.hostId === me && p.id !== me && (
              <IconButton
                icon="crown"
                label="Donner le rôle d'hôte"
                title={`Donner le rôle d'hôte à ${p.name}`}
                size="sm"
                onClick={() => onGiveHost(p)}
              />
            )}
          </li>
        ))}
      </ol>
      <Note className="people-note">
        Pas de classement dans cette activité : les scores sont gardés tels quels jusqu'à une réinitialisation de la
        partie (onglet Partie).
      </Note>
    </>
  );
}
