// A poll of the chat (openspec: add-poll-app, poll-activity « Carte du sondage dans le chat »): posted by a player (or
// continued from the activity), in a Panel — its question, « Ton sondage » or « Sondage de Hugo » and its kind, its
// time left (Countdown), every setting as a pill from the start (duration, nominative or secret, minimum of votes);
// answered there (a choice, a text, a point of the gradient, with the Sondage's own views), my answer kept in view once
// sent; while open, the way to its minimum and who answered (not when secret); « Terminer » for its author only;
// closed, its results in the same message, validated or not.
import { useState } from 'react';
import { hueColor, Poll } from '@slopesque/engines';
import type { ChatPollView, MemberView, PollAnswer as Answer } from '@slopesque/shared';
import { useClockSkew } from '../../app/hooks';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, cls, Countdown, Icon, Note, Panel, Stack, Who } from '../../design';
import { answers, closedVerdict } from './model';
import { AnsweredChips, PollPills, PollProgress } from './PollCardParts';
import { PollAnswer } from './PollAnswer';
import { PollResults } from './PollResults';

export function PollCard({
  id,
  cp,
  members,
  me,
}: {
  id: number;
  cp: ChatPollView;
  members: Map<string, MemberView>;
  me: string;
}) {
  const room = useStore(s => s.room)!,
    skew = useClockSkew();
  const [pick, setPick] = useState<Answer | null>(null),
    [free, setFree] = useState(''),
    [note, setNote] = useState('');
  const author = cp.author ? members.get(cp.author) : undefined,
    mine = cp.author === me,
    answered = cp.mine !== null;
  const answer = cp.poll.kind === 'free' ? free.trim() : pick;
  const send = async () => {
    if (answered || answer === null || answer === '') return;
    const r = await request('poll:chat-answer', { id, answer });
    setNote(r.ok ? '' : r.error);
  };
  const end = async () => {
    const r = await request('poll:chat-end', { id });
    setNote(r.ok ? '' : r.error);
  };

  let body;
  if (cp.closed && cp.outcome) {
    const name = (x: string) => (x === me ? 'Toi' : (members.get(x)?.name ?? '?')),
      color = (x: string) => hueColor(members.get(x)?.hue ?? 0);
    body = (
      <PollResults
        poll={cp.poll}
        answers={cp.answers ?? {}}
        outcome={cp.outcome}
        who={{ name, color }}
        secret={cp.secret}
        custom={room.emoji}
        edge="Départagé par l'auteur"
      />
    );
  } else
    body = (
      <PollAnswer
        poll={cp.poll}
        mine={cp.mine ?? undefined}
        pick={pick}
        free={free}
        can={!cp.closed && !answered}
        color={hueColor(members.get(me)?.hue ?? 222)}
        custom={room.emoji}
        onPick={setPick}
        onFree={setFree}
        onSubmit={() => void send()}
      />
    );

  const verdict = closedVerdict(cp),
    kind = `${Poll.POLL_KINDS[cp.poll.kind].name}${cp.poll.kind === 'gradient' && cp.poll.choices.length > 2 ? ' 2D' : ''}`;
  return (
    <li className={cls('msg chat-poll', cp.closed ? 'is-over' : 'is-open')} data-msg={id}>
      <Panel className="chat-poll-panel">
        <Stack dir="row" gap={3} align="start" className="chat-poll-head">
          <Icon name="vote" size={16} />
          <span className="chat-poll-q">
            <b>{cp.poll.question}</b>
            <small className="chat-poll-by">
              {mine ? (
                'Ton sondage'
              ) : author ? (
                <>
                  Sondage de <Who name={author.name} hue={author.hue} />
                </>
              ) : (
                'Sondage'
              )}
              {` · ${kind}`}
            </small>
          </span>
          {!cp.closed && (
            <Countdown deadline={cp.deadline} skew={skew} className="chat-poll-left" title="Temps restant" />
          )}
        </Stack>
        <PollPills cp={cp} />
        <div className="chat-poll-body">
          <div className="poll-box">{body}</div>
        </div>
        {!cp.closed && answered && (
          <p className="chat-poll-done">Réponse envoyée ✓ — les résultats s'afficheront ici.</p>
        )}
        {!cp.closed && <PollProgress cp={cp} members={room.members} />}
        {!cp.closed && !cp.secret && <AnsweredChips ids={cp.answered} members={members} me={me} />}
        {cp.closed ? (
          <p className="chat-poll-count">
            {`Terminé · ${answers(cp.count)} · `}
            <b className={cls('chat-poll-verdict', verdict.ok ? 'is-ok' : 'is-missed')}>{verdict.text}</b>
          </p>
        ) : (
          (!answered || mine) && (
            <Stack dir="row" gap={3} wrap className="chat-poll-actions">
              {!answered && (
                <Button
                  size="sm"
                  className="chat-poll-action"
                  disabled={answer === null || answer === ''}
                  onClick={() => void send()}
                >
                  Valider ma réponse
                </Button>
              )}
              {mine && (
                <Button variant="ghost" size="sm" className="chat-poll-action" onClick={() => void end()}>
                  Terminer le sondage
                </Button>
              )}
            </Stack>
          )
        )}
        {note && <Note tone="alert">{note}</Note>}
      </Panel>
    </li>
  );
}
