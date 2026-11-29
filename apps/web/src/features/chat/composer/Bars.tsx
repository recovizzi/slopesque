// Above the chat's field: the picture waiting to be sent (with a text, alone, or as a screamer; its Thumb's corner
// button takes it back), and the message being answered (✕: no longer a reply), its mentions with their
// current name, as plain text (a quote).
import type { MemberView, MessageView } from '@slopesque/shared';
import { cls, Icon, IconButton, Thumb } from '../../../design';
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

export function ReplyBar(p: {
  m: MessageView;
  members: Map<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  onCancel: () => void;
}) {
  return (
    <div className="reply-bar">
      <Icon name="reply" />
      <span className="reply-who">
        Réponse à <Author id={p.m.from} members={p.members} me={p.me} />
      </span>
      <span className="reply-quote">
        <QuoteText parts={quoteParts(p.m)} custom={p.custom} mentions={mentionMarks(p.m, p.members, p.me)} />
      </span>
      <IconButton icon="close" label="Ne plus répondre" size="sm" onClick={p.onCancel} />
    </div>
  );
}
