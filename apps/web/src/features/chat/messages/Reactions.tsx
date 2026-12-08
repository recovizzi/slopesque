// Reactions (openspec: chat-activity, Réactions): the bar under a hovered message — my 4 last reactions, « + » for the
// picker, « Répondre », and « Modifier » on my message I may still edit (openspec: add-message-edit) — and the reactions given, each with its count and who (hovered: the names, design/HoverTip).
import type { Ref } from 'react';
import type { MemberView } from '@slopesque/shared';
import { cls, cssVars, Icon, Pressable, RichText } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { reactionLabel, reactionNames } from '../model';

/** An emoji of a reaction: unicode, or `:name:` of the room's custom emoji (its picture). */
const Emoji = ({ e, custom }: { e: string; custom: CustomEmoji[] }) => (
  <span>
    <RichText text={e} custom={custom} links={false} />
  </span>
);

interface BarProps {
  recent: string[];
  custom: CustomEmoji[];
  /** Where it floats under the message (from the pointer, Message.tsx). */
  left: number | null;
  onReact: (e: string) => void;
  onMore: (anchor: Element) => void;
  onReply: () => void;
  /** My message, still editable: the pencil, right of « Répondre ». */
  onEdit?: () => void;
  ref?: Ref<HTMLDivElement>;
}

export function ReactBar({ recent, custom, left, onReact, onMore, onReply, onEdit, ref }: BarProps) {
  return (
    <div
      ref={ref}
      className="react-bar"
      role="toolbar"
      aria-label="Réagir au message"
      style={left === null ? undefined : cssVars({ 'bar-left': `${left}px` })}
    >
      {recent.map(e => (
        <Pressable key={e} onClick={() => onReact(e)} title={`Réagir ${e}`} aria-label={`Réagir ${e}`}>
          <Emoji e={e} custom={custom} />
        </Pressable>
      ))}
      <Pressable
        className="react-more"
        title="Autre emoji"
        aria-label="Autre emoji"
        onClick={ev => onMore(ev.currentTarget)}
      >
        <Icon name="plus" />
      </Pressable>
      <Pressable className="react-reply" title="Répondre" aria-label="Répondre" onClick={onReply}>
        <Icon name="reply" />
      </Pressable>
      {onEdit && (
        <Pressable className="react-edit" title="Modifier" aria-label="Modifier" onClick={onEdit}>
          <Icon name="pencil" />
        </Pressable>
      )}
    </div>
  );
}

export function Reactions(p: {
  reactions: Record<string, string[]>;
  members: ReadonlyMap<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  onReact: (e: string) => void;
}) {
  const list = Object.entries(p.reactions);
  if (!list.length) return null;
  return (
    <div className="reactions">
      {list.map(([e, ids]) => {
        const mine = ids.includes(p.me);
        return (
          <Pressable
            key={e}
            className={cls('reaction', mine && 'mine')}
            onClick={() => p.onReact(e)}
            data-names={reactionNames(ids, p.members, p.me)}
            aria-pressed={mine}
            aria-label={reactionLabel(e, ids.length)}
          >
            <Emoji e={e} custom={p.custom} />
            {ids.length > 1 && <b>{ids.length}</b>}
          </Pressable>
        );
      })}
    </div>
  );
}
