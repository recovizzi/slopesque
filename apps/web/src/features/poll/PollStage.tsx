// The Sondage on the stage (openspec: poll-activity): the host writes the poll, the candidates answer it within the
// answer time (the host may too: their answer breaks a tie for number 1), then everyone sees the results. The server
// keeps the answers (hidden while open) and closes the poll; the panel shows and sends intents.
import { useState, type DragEvent } from 'react';
import { Poll, hueColor } from '@slopesque/engines';
import type { MemberView, PollAnswer as Answer, PollView } from '@slopesque/shared';
import { useServerNow } from '../../app/hooks';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { EmptyState, Note, StageHead, StageLayout, Timer } from '../../design';
import { formatDuration } from '../../lib/time';
import { emptyDraft, publishBody } from './model';
import { PollActions, type Role } from './PollActions';
import { PollAnswer } from './PollAnswer';
import { PollCompose } from './PollCompose';
import { PollResults } from './PollResults';

export function PollStage() {
  const room = useStore(s => s.room)!,
    me = useStore(s => s.account)!.id;
  const pv = room.poll,
    members = new Map(room.members.map(m => [m.id, m]));
  const host = room.hostId ? members.get(room.hostId) : undefined;
  const role: Role = room.hostId === me ? 'host' : members.get(me)?.playing ? 'candidate' : 'spectator';
  const [draft, setDraft] = useState(() => emptyDraft()),
    [note, setNote] = useState('');
  // my answer being chosen belongs to one phase of one round: a new one starts with none
  const at = `${pv.round}:${pv.phase}`;
  const [chosen, setChosen] = useState<Chosen>({ at, pick: null, free: '' });
  const { pick, free } = chosen.at === at ? chosen : { pick: null, free: '' };
  const setPick = (p: Answer | null) => setChosen({ at, pick: p, free });
  const setFree = (f: string) => setChosen({ at, pick, free: f });

  const say = (r: { ok: true } | { ok: false; error: string }) => setNote(r.ok ? '' : r.error);
  const answer = pv.poll?.kind === 'free' ? free.trim() : pick;
  const validate = async () => {
    if (answer !== null && answer !== '') say(await request('poll:answer', { answer }));
  };

  let view = null;
  if (pv.phase === 'writing')
    view =
      role === 'host' ? (
        <PollCompose draft={draft} onDraft={setDraft} note={note} onNote={setNote} />
      ) : (
        <EmptyState framed className="poll-wait">
          Le sondage arrive…
        </EmptyState>
      );
  else if (pv.poll && pv.phase === 'open')
    view = (
      <PollAnswer
        poll={pv.poll}
        mine={pv.mine ?? undefined}
        pick={pick}
        free={free}
        can={role !== 'spectator' && pv.mine === null}
        color={hueColor(members.get(me)?.hue ?? 222)}
        custom={room.emoji}
        onPick={setPick}
        onFree={setFree}
        onSubmit={() => void validate()}
      />
    );
  else if (pv.poll && pv.outcome) {
    const name = (id: string) => (id === me ? 'Toi' : (members.get(id)?.name ?? '?')),
      color = (id: string) => hueColor(members.get(id)?.hue ?? 0);
    view = (
      <PollResults
        poll={pv.poll}
        answers={pv.answers ?? {}}
        outcome={pv.outcome}
        who={{ name, color }}
        secret={pv.secret}
        custom={room.emoji}
        edge="Avantage hôte"
      />
    );
  }

  // a file dropped outside a choice's row is refused (the browser would open it in the panel)
  const refuse = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'none';
  };
  return (
    <StageLayout
      head={<PollHead pv={pv} host={host} />}
      areaProps={{ onDragOver: refuse, onDrop: e => e.preventDefault() }}
      actions={
        <>
          <PollActions
            pv={pv}
            role={role}
            host={host}
            players={room.members.filter(p => p.playing && p.id !== room.hostId)}
            canPublish={Poll.ready(draft)}
            canValidate={answer !== null && answer !== ''}
            onPublish={async () => say(await request('poll:publish', publishBody(draft)))}
            onValidate={validate}
            onNext={() => {
              setDraft(emptyDraft(draft.kind));
              void request('poll:next');
            }}
          />
          {note && pv.phase !== 'writing' && <Note tone="alert">{note}</Note>}
        </>
      }
    >
      <div className="poll-box">{view}</div>
    </StageLayout>
  );
}

interface Chosen {
  at: string;
  pick: Answer | null;
  free: string;
}

/** The question (« Sondage » while it is written), its kind and host, and the answer time left while it is open. */
function PollHead({ pv, host }: { pv: PollView; host: MemberView | undefined }) {
  const deadline = pv.phase === 'open' ? pv.deadline : null;
  const now = useServerNow(500, !!deadline);
  const shown = pv.phase !== 'writing' ? pv.poll : null;
  const left = deadline ? Math.max(0, deadline - now) : 0;
  return (
    <StageHead
      title={shown ? shown.question : 'Sondage'}
      sub={`Sondage ${pv.round}${shown ? ` · ${Poll.POLL_KINDS[shown.kind].name}` : ''} · hôte ${host?.name ?? '—'}`}
      timer={
        deadline && (
          <Timer ratio={left / (pv.seconds * 1000)} urgent={left < 10_000}>
            {formatDuration(left, 'long')}
          </Timer>
        )
      }
    />
  );
}
