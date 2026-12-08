// Replies (openspec: chat-activity, Réponses): above a reply, the quote of the message it answers (one line, cut by
// CSS; a click goes to it, hovering shows it whole in a bubble above it), or « supprimé » past 30 days. Its mentions
// show each player's current name, as in the list, but as plain text: a quote, no colour (openspec: add-mentions).
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { MemberView, Quote } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { Icon, Pressable, RichText, Who } from '../../../design';
import { bubbleAt } from '../../../lib/floating';
import type { CustomEmoji } from '../../../lib/emoji';
import type { MentionMark } from '../../../lib/rich-text';
import { mentionMarks, quoteMarks } from '../../../lib/mentions';
import { fullQuoteParts, quoteParts, removedLabel, type QuotePart } from '../model';

/** A quote's pieces: the player's text with the room's emoji and its mentions (the current name, as plain text: no
 *  colour in a quote; no link: it is one line), what a picture was. The player's text is the quoted text whole
 *  (quoteParts), where the mentions' places are read. */
export function QuoteText(p: { parts: QuotePart[]; custom: CustomEmoji[]; mentions?: MentionMark[] }) {
  return p.parts.map((x, i) =>
    x.kind === 'em' ? (
      <i key={i}>{x.text}</i>
    ) : x.kind === 'text' ? (
      <RichText key={i} text={x.text} custom={p.custom} links={false} mentions={p.mentions} plainMentions />
    ) : (
      x.text
    ),
  );
}

/** Who wrote it, in their colour (« Toi » for me), or nothing (the room). */
export function Author({
  id,
  members,
  me,
}: {
  id: string | null;
  members: ReadonlyMap<string, MemberView>;
  me: string;
}) {
  const m = id ? members.get(id) : null;
  return m ? <Who name={id === me ? 'Toi' : m.name} hue={m.hue} /> : null;
}

export interface ReplyRefProps {
  q: Quote;
  members: ReadonlyMap<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  onJump: (id: number) => void;
  /** Hovered (the quote's place on the screen), or left (null). */
  onHover: (h: { id: number; at: DOMRect } | null) => void;
}

export function ReplyRef({ q, members, me, custom, onJump, onHover }: ReplyRefProps) {
  if (q.gone)
    return (
      <span className="reply-ref is-gone">
        <Icon name="replied" />
        <span className="reply-quote">
          <i>Message de plus de 30 jours, supprimé</i>
        </span>
      </span>
    );
  return (
    <Pressable
      className="reply-ref"
      data-msg={q.id}
      onClick={() => onJump(q.id)}
      title="Aller au message cité"
      onPointerEnter={e => onHover({ id: q.id, at: e.currentTarget.getBoundingClientRect() })}
      onPointerLeave={() => onHover(null)}
    >
      <Icon name="replied" />
      <span className="reply-who">
        <Author id={q.from} members={members} me={me} />
      </span>
      <span className="reply-quote">
        <QuoteText parts={quoteParts(q)} custom={custom} mentions={quoteMarks(q, members, me)} />
      </span>
    </Pressable>
  );
}

/** The message quoted, whole (or what the reply kept of it, with the mentions it kept), in a bubble above its quote. */
export function QuotePop({ id, at, custom }: { id: number; at: DOMRect; custom: CustomEmoji[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const room = useStore(s => s.room),
    me = useStore(s => s.account?.id ?? '');
  useLayoutEffect(() => {
    const el = ref.current!,
      p = bubbleAt(at, { width: el.offsetWidth, height: el.offsetHeight }, innerWidth, false);
    Object.assign(el.style, { left: `${p.left}px`, top: `${p.top}px` });
  });
  const list = room?.chat.messages ?? [],
    m = list.find(x => x.id === id);
  const kept = list.find(x => x.reply?.id === id)?.reply,
    q = m ?? kept;
  const members = new Map((room?.members ?? []).map(x => [x.id, x]));
  let body;
  if (!q || ('gone' in q && q.gone)) body = <i>Ce message n'existe plus.</i>;
  else {
    const media = m?.media,
      who = q.from && members.has(q.from) ? <Author id={q.from} members={members} me={me} /> : null;
    body = (
      <>
        {who && <>{who} </>}
        {!media ? (
          <QuoteText
            parts={fullQuoteParts(q)}
            custom={custom}
            mentions={m ? mentionMarks(m, members, me) : kept ? quoteMarks(kept, members, me) : undefined}
          />
        ) : media.removed ? (
          <i>{removedLabel(media.kind)}</i>
        ) : media.src ? (
          <img src={media.src} width={media.w} height={media.h} alt="" />
        ) : media.kind === 'sticker' ? (
          <i>Sticker plus disponible</i>
        ) : (
          <>
            📷 <i>Image expirée</i>
          </>
        )}
      </>
    );
  }
  return createPortal(
    <div ref={ref} className="quote-pop">
      <div className="msg-body">{body}</div>
    </div>,
    document.body,
  );
}
