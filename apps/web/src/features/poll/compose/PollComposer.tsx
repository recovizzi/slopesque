// The Sondage written on its own (openspec: add-poll-app, « Compositeur du Sondage »): the personal application's
// content, never the activity's stage — any player writes a poll (PollCompose: the question, the kind, the choices and
// their pictures, the gradient's propositions and its shape) and sends it into the chat with its own settings
// (« Envoi dans le chat »: duration, minimum of votes, secret), the button's line summing them up. Once sent, the form
// starts again blank (the kind kept, as the activity's « Nouveau sondage ») but keeps the duration and the secret.
// Controlled: its user keeps the draft and the settings (PollApp: in the app's memory, for as long as the app is open;
// the settings' first values are the room's Sondage settings, Profil → Partie: firstSettings). Laid out as a stage
// (StageLayout): it follows the size container `stage` it is mounted in.
//   draft, onDraft         the poll being written (emptyDraft() at first)
//   settings, onSettings   its own settings (firstSettings(room.poll) at first)
//   onSent                 the poll is in the chat (its message's id): e.g. to say it, or go back to the room
import { useState, type Dispatch, type DragEvent, type SetStateAction } from 'react';
import { Poll } from '@slopesque/engines';
import { activeIds } from '@slopesque/shared';
import { useServerNow } from '../../../app/hooks';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { Button, Note, ScrollArea, StageHead, StageLayout } from '../../../design';
import { emptyDraft, onlineCount, type Draft } from '../model';
import { PollCompose } from '../PollCompose';
import { canSend, postBody, summary, type SendSettings } from './send';
import { SendSettingsBlock } from './SendSettings';

export interface PollComposerProps {
  draft: Draft;
  onDraft: Dispatch<SetStateAction<Draft>>;
  settings: SendSettings;
  onSettings: Dispatch<SetStateAction<SendSettings>>;
  onSent?: (id: number) => void;
}

export function PollComposer({
  draft,
  onDraft: setDraft,
  settings,
  onSettings: setSettings,
  onSent,
}: PollComposerProps) {
  const room = useStore(s => s.room)!;
  const [note, setNote] = useState(''),
    [busy, setBusy] = useState(false);
  const now = useServerNow(60_000),
    members = activeIds(room.members, now).length, // the most the minimum can be: the members active within the week
    online = onlineCount(room.members);
  const min = Poll.minVotes(settings.min, online, members);

  const send = async () => {
    if (!canSend(draft) || busy) return;
    setBusy(true);
    const r = await request('poll:post', postBody(draft, settings));
    setBusy(false);
    if (!r.ok) {
      setNote(r.error);
      return;
    }
    setNote('');
    setDraft(d => emptyDraft(d.kind));
    setSettings(s => ({ ...s, min: null }));
    onSent?.(r.value.id);
  };

  // a file dropped outside a choice's row is refused (the browser would open it in the panel)
  const refuse = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'none';
  };
  return (
    <StageLayout
      className="poll-composer"
      head={
        <StageHead
          title="Nouveau sondage"
          sub="Application personnelle · envoyé dans le chat du salon quand il est prêt"
        />
      }
      areaProps={{ onDragOver: refuse, onDrop: e => e.preventDefault() }}
      actions={
        <div className="actions">
          <Button
            size="big"
            icon="send"
            busy={busy}
            busyText="Envoi…"
            disabled={!canSend(draft)}
            onClick={() => void send()}
          >
            Envoyer dans le chat
          </Button>
          <Note align="center" size="inherit" className="poll-composer-summary">
            {`${summary(settings, min)} · ton brouillon reste ici tant que l'application est ouverte.`}
          </Note>
        </div>
      }
    >
      <ScrollArea className="poll-composer-body" viewClassName="poll-composer-form">
        <PollCompose draft={draft} onDraft={setDraft} note={note} onNote={setNote} />
        <SendSettingsBlock
          value={settings}
          onChange={v => setSettings(s => ({ ...s, ...v }))}
          min={min}
          members={members}
          online={online}
        />
      </ScrollArea>
    </StageLayout>
  );
}
