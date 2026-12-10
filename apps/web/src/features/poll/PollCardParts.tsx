// The parts of a chat poll's card (openspec: add-poll-app): its settings as pills, the way to its minimum (a Meter and
// « 2 / 4 votes pour valider · 5 attendus »), who answered (a Chip each, not their answer).
import { hueColor } from '@slopesque/engines';
import { activeIds, type ChatPollView, type MemberView } from '@slopesque/shared';
import { useServerNow } from '../../app/clock';
import { Badge, Chip, Meter, Stack } from '../../design';
import { expectedVoters, fmtDuration, votes } from './model';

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

/** While open: its votes towards its minimum (validation), and how many voters it still expects: the members active
 *  within the week (a poll closes when all of them answered), never fewer than the answers it has. */
export function PollProgress({ cp, members }: { cp: ChatPollView; members: readonly MemberView[] }) {
  const now = useServerNow(60_000),
    expected = expectedVoters(activeIds(members, now).length, cp.count);
  return (
    <div className="chat-poll-progress">
      <Meter className="chat-poll-meter" size="sm" value={cp.count / cp.min} tone={cp.validated ? 'ok' : 'accent'} />
      <span className="chat-poll-goal">
        <b>{cp.count}</b>
        {` / ${votes(cp.min)} pour valider · ${expected} attendu${expected > 1 ? 's' : ''}`}
      </span>
    </div>
  );
}

/** Who answered already (a poll that isn't secret). */
export function AnsweredChips({
  ids,
  members,
  me,
}: {
  ids: string[];
  members: ReadonlyMap<string, MemberView>;
  me: string;
}) {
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
