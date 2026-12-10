// A vote in the chat (openspec: chat-activity, Votes dans le chat), in a Panel: what is proposed, the time left
// (Countdown), the count, Oui (green) / Non (red) for the players connected at its start; over: its result. What
// fails is said under the chat (the store's note): the vote is in the chat.
import { needed, type Vote } from '@slopesque/engines';
import type { MemberView } from '@slopesque/shared';
import { useClockSkew } from '../../app/clock';
import { request } from '../../app/net';
import { Button, cls, Countdown, Icon, Meter, type MeterTone, Note, Panel, Who } from '../../design';
import { say } from '../chat/actions';
import { voteCount } from './model';

const RESULT = {
  yes: 'Accepté',
  no: 'Refusé',
  cancelled: 'Annulé (le serveur a redémarré)',
} as const;

/** The classes of its line in the chat: the vote, and where it stands. */
export const voteLineClass = (v: Vote) => cls('vote', v.result ? `is-over is-${v.result}` : 'is-open');

export function VoteCard({
  id,
  v,
  members,
  me,
}: {
  id: number;
  v: Vote;
  members: ReadonlyMap<string, MemberView>;
  me: string;
}) {
  const skew = useClockSkew();
  const need = needed(v),
    n = v.yesVoters.length + v.noVoters.length,
    mine = v.yesVoters.includes(me) ? 'yes' : v.noVoters.includes(me) ? 'no' : null;
  const by = members.get(v.by);
  const cast = async (yes: boolean) => {
    say(await request('vote:cast', { id, yes }));
  };
  const share = (k: number) => k / Math.max(1, v.voters.length);
  const segments: { value: number; tone: MeterTone }[] = [
    { value: share(v.yesVoters.length), tone: 'ok' },
    { value: share(v.noVoters.length), tone: 'danger' },
  ];
  const choice = (yes: boolean) => {
    const on = mine === (yes ? 'yes' : 'no');
    return (
      <Button
        size="sm"
        className={cls('vote-choice', yes ? 'vote-yes' : 'vote-no')}
        pressed={on}
        onClick={() => void cast(yes)}
      >
        {on && <span aria-hidden="true">✓</span>}
        {yes ? 'Oui' : 'Non'}
      </Button>
    );
  };
  return (
    <Panel className="vote-panel">
      <div className="vote-head">
        <Icon name="vote" size={16} className="vote-icon" />
        <span className="vote-q">
          {by ? <Who name={v.by === me ? 'Toi' : by.name} hue={by.hue} /> : '?'} {v.label}
        </span>
        {!v.result && (
          <Countdown deadline={v.deadline} skew={skew} hours={false} className="vote-left" title="Temps restant" />
        )}
      </div>
      <Meter className="vote-bar" size="sm" segments={segments} />
      <p className="vote-count">{voteCount(v.yesVoters.length, v.noVoters.length, need, v.voters.length)}</p>
      {v.result ? (
        <p className={cls('vote-result', v.result === 'yes' ? 'ok' : 'ko')}>
          {v.result === 'quorum' ? `Pas assez de votes : ${n} sur ${need}` : RESULT[v.result]}
        </p>
      ) : v.voters.includes(me) ? (
        <div className="vote-choices">
          {choice(true)}
          {choice(false)}
        </div>
      ) : (
        <Note>
          {v.target === me ? 'Ce vote te concerne : tu ne votes pas.' : 'Absent à son lancement : tu ne votes pas.'}
        </Note>
      )}
    </Panel>
  );
}
