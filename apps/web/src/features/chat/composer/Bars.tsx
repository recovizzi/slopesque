// Above the chat's field: the picture waiting to be sent (with a text, alone, or as a screamer; its Thumb's corner
// button takes it back), the message being answered (✕: no longer a reply) or the message of mine being edited (✕: the
// edit cancelled; openspec: add-message-edit), each as it is now, its mentions with their current name, as plain text
// (a quote).
import type { ReactNode } from 'react';
import type { MemberView, MessageView } from '@slopesque/shared';
import { cls, Icon, IconButton, Thumb, type IconName } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { mentionMarks, quoteParts } from '../model';
import { Author, QuoteText } from '../messages/Reply';
import type { Attach } from './useAttachments';

const KIND = { image: 'Image', sticker: 'Sticker', gif: 'GIF' };
const thumb = (a: Attach) => (a.kind === 'gif' ? a.gif.url : a.kind === 'image' ? a.url : a.src);

export function AttachBar({ attach, sending, onDrop }: { attach: Attach; sending: boolean; onDrop: () => void }) {
  return (
    <div className={cls('attach-bar', sending && 'is-sending')}>
      <Thumb className="attach-thumb" src={thumb(attach)} fit="contain" onRemove={onDrop} />
      <span className="attach-text">
        <b>{KIND[attach.kind]}</b>
        <small>
          {sending ? 'Envoi…' : "Écris un texte pour l'accompagner (facultatif), puis Entrée — ou /effet screamer"}
        </small>
      </span>
    </div>
  );
}

interface BarProps {
  m: MessageView;
  members: Map<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  onCancel: () => void;
}

/** A message quoted above the field: what the bar is for (its icon, its words, its ✕), the message as it is now. */
function QuoteBar(p: BarProps & { className: string; icon: IconName; who: ReactNode; cancel: string }) {
  return (
    <div className={p.className}>
      <Icon name={p.icon} />
      <span className="reply-who">{p.who}</span>
      <span className="reply-quote">
        <QuoteText parts={quoteParts(p.m)} custom={p.custom} mentions={mentionMarks(p.m, p.members, p.me)} />
      </span>
      <IconButton icon="close" label={p.cancel} size="sm" onClick={p.onCancel} />
    </div>
  );
}

export const ReplyBar = (p: BarProps) => (
  <QuoteBar
    {...p}
    className="reply-bar"
    icon="reply"
    who={
      <>
        Réponse à <Author id={p.m.from} members={p.members} me={p.me} />
      </>
    }
    cancel="Ne plus répondre"
  />
);

export const EditBar = (p: BarProps) => (
  <QuoteBar
    {...p}
    className="reply-bar edit-bar"
    icon="pencil"
    who="Modifier ton message"
    cancel="Annuler la modification"
  />
);
