// The players (the left drawer of the activities without points and of the Chat activity), the host first: their
// photo, presence, social credit (in the Chat activity) and role; the host can hand over the role.
import type { MemberView } from '@slopesque/shared';
import { usePlayers } from '../../app/players';
import { useStore } from '../../app/store';
import { Crown, IconButton, List, Note, PlayerRow, ScrollArea } from '../../design';
import { CreditBadge } from '../credit/Credit';

export function People({ onGiveHost }: { onGiveHost: (m: MemberView) => void }) {
  const room = useStore(s => s.room)!;
  const { me, isMe, isHost } = usePlayers();
  const list = [...room.members].sort((a, b) => Number(isHost(b.id)) - Number(isHost(a.id)) || a.joinedAt - b.joinedAt);
  return (
    <>
      <ScrollArea>
        <List as="ol" variant="bare" className="people">
          {list.map(p => (
            <PlayerRow
              key={p.id}
              className="person"
              name={p.name}
              hue={p.hue}
              photo={p.photo}
              me={isMe(p.id)}
              host={isHost(p.id)}
              crown={false}
              presence={{ state: p.presence, since: p.awaySince }}
              aside={
                <>
                  {room.activity.activity === 'chat' && <CreditBadge v={p.credit} />}
                  <span className="role">
                    {isHost(p.id) ? (
                      <>
                        <Crown size="sm" aria-hidden />
                        hôte
                      </>
                    ) : p.playing ? (
                      'joueur'
                    ) : (
                      'membre'
                    )}
                  </span>
                  {isHost(me) && !isMe(p.id) && (
                    <IconButton
                      icon="crown"
                      label="Donner le rôle d'hôte"
                      title={`Donner le rôle d'hôte à ${p.name}`}
                      size="sm"
                      onClick={() => onGiveHost(p)}
                    />
                  )}
                </>
              }
            />
          ))}
        </List>
      </ScrollArea>
      <Note className="people-note">
        Pas de classement dans cette activité : les scores sont gardés tels quels jusqu'à une réinitialisation de la
        partie (onglet Partie).
      </Note>
    </>
  );
}
