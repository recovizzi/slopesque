// A player's message: the quote it answers, who and what (its text with links and the room's emoji, a picture and its
// text, a link's preview), the reaction bar that shows under its text while hovered, the reactions given, and its time
// when it ends its group (openspec: add-message-times). A double click reacts with my quick reaction. Its mentions
// show each player's current name in his colour; a message that mentions me is marked (openspec: add-mentions). My
// message I may still edit has the pencil in its bar; an edited one ends with « (modifié à 14:35) », and a picture its
// author took off with no text left is a grey line, « Image retirée » (add-message-edit). A click on its picture (not a
// sticker) or its link preview's opens the image viewer (add-image-viewer). A plain click on a link of its text asks
// where to open it: the Navigateur or a new tab (add-browser-app, LinkMenu). A text of one to three emoji only shows
// them large (add-stickers-app, « Grands emoji »: lib/emoji.ts bigEmoji). A kind may show its own content in the
// bubble in place of the text (lines.ts: a document, its card; add-richtext-app).
import { useRef, useState, type MouseEvent } from 'react';
import { mentionsMe, type MemberView, type MessageView } from '@slopesque/shared';
import { toggleGifFavorite } from '../../pickers/gifs/server-gifs';
import { cls, RichText, Timestamp } from '../../../design';
import { bigEmoji, type CustomEmoji } from '../../../lib/emoji';
import { mentionMarks } from '../../../lib/mentions';
import { removedLabel } from '../model';
import { viewChatPicture } from '../pictures/chat-source';
import { useLinkMenu } from '../../pickers/LinkMenu';
import { Line } from './Line';
import { LinkPreview } from './LinkPreview';
import { MediaBox } from './MediaBox';
import { ReactBar, Reactions } from './Reactions';
import { Author, ReplyRef, type ReplyRefProps } from './Reply';
import { ownBody } from './lines';

interface MessageProps {
  m: MessageView;
  members: ReadonlyMap<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  /** My recent reactions (the bar), and my double-click one. */
  recent: string[];
  quick: string;
  /** It ends its group: its time under it. */
  time: boolean;
  /** Its GIF is one of my favourites. */
  favorite: boolean;
  /** The picker is open for it: its bar stays. */
  reacting: boolean;
  /** Its link's video plays. */
  playing: boolean;
  /** Mine, still editable: the pencil in its bar. */
  editable: boolean;
  onEdit: () => void;
  onPlay: () => void;
  onStop: () => void;
  onReact: (emoji: string) => void;
  onMore: (anchor: Element) => void;
  onReply: () => void;
  onJump: ReplyRefProps['onJump'];
  onQuote: ReplyRefProps['onHover'];
}

export function Message(p: MessageProps) {
  const { m } = p;
  const li = useRef<HTMLLIElement>(null),
    bar = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState<number | null>(null);
  const links = useLinkMenu();

  /** The bar goes under the text where the pointer came in (not when it comes back from the bar). */
  function place(e: MouseEvent) {
    const from = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (p.reacting || !li.current || !bar.current || (from && bar.current.contains(from))) return;
    const r = li.current.getBoundingClientRect(),
      w = bar.current.offsetWidth;
    setLeft(Math.round(Math.max(0, Math.min(r.width - w, e.clientX - r.left - w / 2))));
  }

  const mark = m.editedAt ? (
    <>
      {m.text && ' '}
      <span className="msg-edited">
        (modifié à <Timestamp at={m.editedAt} />)
      </span>
    </>
  ) : null;
  const rich = (
    <RichText text={m.text} custom={p.custom} mentions={mentionMarks(m, p.members, p.me)} onLink={links.ask} />
  );
  const text = (
    <>
      {m.kind === 'text' && bigEmoji(m.text, p.custom) ? <span className="msg-big">{rich}</span> : rich}
      {links.menu}
      {mark}
      {m.preview && (
        <LinkPreview
          p={m.preview}
          playing={p.playing}
          onPlay={p.onPlay}
          onStop={p.onStop}
          onLink={links.ask}
          onOpen={() => viewChatPicture(m.id, 'preview')}
        />
      )}
    </>
  );
  const picture = m.media?.removed ? (
    <span className="msg-removed">
      <i>{removedLabel(m.media.kind)}</i> {mark}
    </span>
  ) : (
    m.media && (
      <>
        <MediaBox
          m={m.media}
          favorite={p.favorite}
          onStar={toggleGifFavorite}
          onOpen={() => viewChatPicture(m.id, 'media')}
        />
        {(m.text || mark) && <span className="msg-caption">{text}</span>}
      </>
    )
  );
  const own = ownBody(m);
  const body =
    own &&
    own.render(m, {
      members: p.members,
      me: p.me,
      custom: p.custom,
      edited: mark,
      onEdit: p.editable ? p.onEdit : undefined,
      onLink: links.ask,
    });
  return (
    <Line
      ref={li}
      id={m.id}
      className={cls(
        m.media && !m.media.removed && 'has-media',
        own?.className,
        m.reply && 'is-reply',
        p.reacting && 'is-reacting',
        mentionsMe(m, p.me) && 'is-mention',
      )}
    >
      {m.reply && (
        <ReplyRef q={m.reply} members={p.members} me={p.me} custom={p.custom} onJump={p.onJump} onHover={p.onQuote} />
      )}
      <div
        className="msg-body"
        onMouseEnter={place}
        onDoubleClick={e => {
          if (!(e.target as Element).closest('a, button, input')) p.onReact(p.quick);
        }}
        onMouseDown={e => {
          if (e.detail > 1) e.preventDefault(); // a double click reacts: it doesn't select the text
        }}
      >
        <Author id={m.from} members={p.members} me={p.me} />{' '}
        {own ? (
          <>
            {body}
            {links.menu}
          </>
        ) : (
          picture || <span>{text}</span>
        )}
      </div>
      <ReactBar
        ref={bar}
        recent={p.recent}
        custom={p.custom}
        left={left}
        onReact={p.onReact}
        onMore={p.onMore}
        onReply={p.onReply}
        onEdit={p.editable ? p.onEdit : undefined}
      />
      <Reactions reactions={m.reactions} members={p.members} me={p.me} custom={p.custom} onReact={p.onReact} />
      {p.time && <Timestamp at={m.at} className="msg-time" />}
    </Line>
  );
}
