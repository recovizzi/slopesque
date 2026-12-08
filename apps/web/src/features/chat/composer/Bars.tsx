// Above the chat's field: the picture waiting to be sent (with a text, alone, or as a screamer; its Thumb's corner
// button takes it back), the message being answered (✕: no longer a reply) or the message of mine being edited (✕: the
// edit cancelled; openspec: add-message-edit), each as it is now, its mentions with their current name, as plain text
// (a quote). Editing a picture's message, its picture too: its Thumb's corner button takes it off when the edit is
// sent (put back by the arrow in its corner until then) — never replaced.
import type { ReactNode } from 'react';
import type { MediaView, MemberView, MessageView } from '@slopesque/shared';
import { cls, Icon, IconButton, Thumb, type IconName } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { mentionMarks } from '../../../lib/mentions';
import { quoted, quoteParts } from '../model';
import { Author, QuoteText } from '../messages/Reply';
import type { Attach } from './useAttachments';

const KIND = { image: 'Image', sticker: 'Sticker', gif: 'GIF' };
const thumb = (a: Attach) => (a.kind === 'gif' ? a.gif.url : a.kind === 'image' ? a.url : a.src);

export function AttachBar({ attach, sending, onDrop }: { attach: Attach; sending: boolean; onDrop: () => void }) {
  return (
    <div className={cls('attach-bar', sending && 'is-sending')}>
      {attach.kind === 'image' && !attach.preview ? (
        <Thumb className="attach-thumb" onRemove={onDrop}>
          <Icon name="file" />
        </Thumb>
      ) : (
        <Thumb className="attach-thumb" src={thumb(attach)} fit="contain" onRemove={onDrop} />
      )}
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
  members: ReadonlyMap<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  onCancel: () => void;
}

/** A message quoted above the field: what the bar is for (its icon, its words, its ✕), the message as it is now, and
 *  what the bar adds before its ✕ (`children`). */
function QuoteBar(
  p: BarProps & { className: string; icon: IconName; who: ReactNode; cancel: string; children?: ReactNode },
) {
  return (
    <div className={p.className}>
      <Icon name={p.icon} />
      <span className="reply-who">{p.who}</span>
      <span className="reply-quote">
        <QuoteText parts={quoteParts(quoted(p.m))} custom={p.custom} mentions={mentionMarks(p.m, p.members, p.me)} />
      </span>
      {p.children}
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

const REMOVE = { image: "Retirer l'image", sticker: 'Retirer le sticker', gif: 'Retirer le GIF' };
const RESTORE = { image: "Remettre l'image", sticker: 'Remettre le sticker', gif: 'Remettre le GIF' };

/** `removed`: its picture taken off when the edit is sent; `onRemove` marks it so, or puts it back. */
export const EditBar = ({
  removed,
  onRemove,
  ...p
}: BarProps & { removed: boolean; onRemove: (r: boolean) => void }) => (
  <QuoteBar
    {...p}
    className="reply-bar edit-bar"
    icon="pencil"
    who="Modifier ton message"
    cancel="Annuler la modification"
  >
    {p.m.media && !p.m.media.removed && <EditPicture media={p.m.media} removed={removed} onRemove={onRemove} />}
  </QuoteBar>
);

/** The edited message's picture: its Thumb, whose corner button takes it off (a picture already gone: its icon); taken
 *  off, an empty picture in its place and, in the same corner, an arrow back that puts it back — until the edit is sent.
 *  The edit's own ✕ stays beside it, whatever the panel's width. */
function EditPicture({
  media,
  removed,
  onRemove,
}: {
  media: MediaView;
  removed: boolean;
  onRemove: (r: boolean) => void;
}) {
  if (removed)
    return (
      <Thumb
        className="edit-thumb is-removed"
        size="sm"
        restoreLabel={RESTORE[media.kind]}
        onRestore={() => onRemove(false)}
      >
        <Icon name="imageOff" />
      </Thumb>
    );
  const thumb = {
    className: 'edit-thumb',
    size: 'sm',
    removeLabel: REMOVE[media.kind],
    onRemove: () => onRemove(true),
  } as const;
  return media.src ? (
    <Thumb {...thumb} src={media.src} fit="contain" />
  ) : (
    <Thumb {...thumb}>
      <Icon name="imageOff" />
    </Thumb>
  );
}
