// The parts of a chat poll's card (openspec: add-poll-app): its settings as pills, the way to its minimum (a Meter and
// « 2 / 4 votes pour valider · 5 en ligne »), who answered (a Chip each, not their answer).
import { hueColor } from '@slopesque/engines';
import type { ChatPollView, MemberView } from '@slopesque/shared';
import { Badge, Chip, Meter, Stack } from '../../design';
import { fmtDuration, onlineCount, votes } from './model';

/** Its duration (« · terminé » once closed), nominative or secret, its minimum (green once reached). */
export function PollPills({ cp }: { cp: ChatPollView }) {
  return (
    <Stack as="ul" dir="row" wrap gap={2} className="chat-poll-pills" aria-label="Réglages du sondage">
      <li>
        <Badge tone="neutral" icon="clock">{`Durée ${fmtDuration(cp.seconds)}${cp.closed ? ' · terminé' : ''}`}</Badge>
      </li>
      <li>
        {cp.secret ? (
          <Badge tone="neutral" icon="lock">
            Résultats secrets
          </Badge>
        ) : (
          <Badge tone="neutral" icon="eye">
            Nominatif
          </Badge>
        )}
      </li>
      <li>
        <Badge tone={cp.validated ? 'ok' : 'neutral'} icon="users" data-min={cp.min}>
          {`Minimum ${votes(cp.min)}`}
        </Badge>
      </li>
    </Stack>
  );
}

/** While open: its votes towards its minimum, and how many players are online. */
export function PollProgress({ cp, members }: { cp: ChatPollView; members: readonly MemberView[] }) {
  return (
    <div className="chat-poll-progress">
      <Meter className="chat-poll-meter" size="sm" value={cp.count / cp.min} tone={cp.validated ? 'ok' : 'accent'} />
      <span className="chat-poll-goal">
        <b>{cp.count}</b>
        {` / ${votes(cp.min)} pour valider · ${onlineCount(members)} en ligne`}
      </span>
    </div>
  );
}

/** Who answered already (a poll that isn't secret). */
export function AnsweredChips({ ids, members, me }: { ids: string[]; members: Map<string, MemberView>; me: string }) {
  if (!ids.length) return null;
  return (
    <Stack as="ul" dir="row" wrap gap={2} className="chat-poll-who" aria-label="Ont répondu">
      {ids.map(id => {
        const m = members.get(id);
        return (
          <Chip key={id} color={hueColor(m?.hue ?? 0)} done>
            {id === me ? 'Toi' : (m?.name ?? '?')}
          </Chip>
        );
      })}
    </Stack>
  );
}
