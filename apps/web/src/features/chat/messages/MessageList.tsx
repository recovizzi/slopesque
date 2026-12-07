// The chat's lines (openspec: chat-activity, data-retention, add-message-times): from the start of what is kept (30
// days) or a button for the older ones, then each line — a player's message, a line of the room, a vote, a poll
// continued here, a change of social credit — a separator before the first line of each period (« Aujourd'hui »,
// « Hier »…), the time under the last message of a player's group (lib/chat-times.ts), and the button back to the
// bottom. Hovering a reply's quote shows it whole; a click goes to it. My messages I may still edit have the pencil
// (openspec: add-message-edit), one timer for the list (useEditable).
import { Fragment, useRef, useState } from 'react';
import { literalsOf, type MessageView } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { Button, Divider, Icon, Pressable, RichText, ScrollArea } from '../../../design';
import { markLines, PERIOD_LABELS } from '../../../lib/chat-times';
import { DEFAULT_REACTIONS, THUMBS_UP, type CustomEmoji } from '../../../lib/emoji';
import { CREDIT_LINE_CLASS, CreditCard } from '../../credit/Credit';
import { PollCard, pollLineClass } from '../../poll/PollCard';
import { VoteCard, voteLineClass } from '../../vote/Vote';
import { react } from '../actions';
import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';
import { creditOf, pollOf, voteOf } from '../../../lib/message-data';
import { inScope, lineKind, unreadCount, unreadTitle } from '../model';
import { Line } from './Line';
import { Message } from './Message';
import { ProposalLine } from './ProposalLine';
import { QuotePop } from './Reply';
import { useChatScroll } from './useChatScroll';
import { useEditable } from './useEditable';
import { useToday } from './useToday';
import { startChatVideo, useChatVideo } from '../video/store';

const NONE: never[] = [];

interface MessageListProps {
  custom: CustomEmoji[];
  onReply: (m: MessageView) => void;
  /** The pencil of my message clicked: the field edits it. */
  onEdit: (m: MessageView) => void;
}

export function MessageList({ custom, onReply, onEdit }: MessageListProps) {
  // the room's parts the lines show (not the whole room: a game's moves don't draw the chat again)
  const messages = useStore(s => s.room!.chat.messages),
    scope = useStore(s => s.room!.scope),
    roomMembers = useStore(s => s.room!.members);
  const account = useStore(s => s.account)!,
    recentUsed = useStore(s => s.device.recent);
  const favorites = account.gifFavorites ?? NONE;
  const listRef = useRef<HTMLUListElement>(null);
  const scroll = useChatScroll(listRef);
  const today = useToday();
  const playing = useChatVideo(s => s.video?.msg ?? null); // the message whose video plays (features/chat/video)
  const [reacting, setReacting] = useState<{ id: number; anchor: Element } | null>(null); // the picker, for a message
  const [quote, setQuote] = useState<{ id: number; at: DOMRect } | null>(null);
  const members = new Map(roomMembers.map(m => [m.id, m])),
    me = account.id;
  const editable = useEditable(messages, me);
  const recent = recentUsed.length ? recentUsed : DEFAULT_REACTIONS;
  const shown = messages.filter(m => inScope(m, scope));
  const marks = markLines(
    shown.map(m => ({ at: m.at, author: lineKind(m) === 'message' ? m.from : null })),
    today,
  );

  /** To a message quoted: in the middle of the list, flashed. */
  function jump(id: number) {
    const el = listRef.current?.querySelector<HTMLElement>(`:scope > [data-msg="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.remove('is-flash');
    void el.offsetWidth; // the animation again
    el.classList.add('is-flash');
  }

  function line(m: MessageView, time: boolean) {
    switch (lineKind(m)) {
      case 'vote':
        return (
          <Line key={m.id} id={m.id} className={voteLineClass(voteOf(m)!)}>
            <VoteCard id={m.id} v={voteOf(m)!} members={members} me={me} />
          </Line>
        );
      case 'poll':
        return (
          <Line key={m.id} id={m.id} className={pollLineClass(pollOf(m)!)}>
            <PollCard id={m.id} cp={pollOf(m)!} members={members} me={me} />
          </Line>
        );
      case 'credit':
        return (
          <Line key={m.id} id={m.id} className={CREDIT_LINE_CLASS}>
            <CreditCard data={creditOf(m)!} members={members} me={me} />
          </Line>
        );
      case 'proposal':
        return <ProposalLine key={m.id} m={m} members={members} me={me} custom={custom} />;
      case 'system':
        return (
          <Line key={m.id} id={m.id} className="sys">
            <span>
              <RichText text={m.text} custom={custom} links={false} literal={literalsOf(m.data)} />
            </span>
          </Line>
        );
      default:
        return (
          <Message
            key={m.id}
            m={m}
            members={members}
            me={me}
            custom={custom}
            recent={recent}
            quick={account.quick || THUMBS_UP}
            favorite={!!m.media?.gif && favorites.some(f => f.id === m.media!.gif!.id)}
            time={time}
            reacting={reacting?.id === m.id}
            playing={playing === m.id}
            onPlay={() => m.preview?.youtube && startChatVideo(m.id, m.preview.youtube, m.preview.title)}
            onStop={() => useChatVideo.getState().close()}
            onReact={e => void react(m.id, e)}
            onMore={anchor => setReacting({ id: m.id, anchor })}
            onReply={() => onReply(m)}
            editable={editable.has(m.id)}
            onEdit={() => onEdit(m)}
            onJump={jump}
            onQuote={setQuote}
          />
        );
    }
  }

  return (
    <>
      <ScrollArea
        as="ul"
        className="chat-scroll"
        viewClassName="chat"
        ref={listRef}
        data-chat
        onScroll={scroll.onScroll}
        onWheel={scroll.onWheel}
      >
        {scroll.hasMore ? (
          <li className="msg sys chat-start">
            {scroll.loadingMore ? (
              'Chargement…'
            ) : (
              <Button variant="ghost" size="sm" className="chat-more" onClick={() => void scroll.more()}>
                Messages plus anciens
              </Button>
            )}
          </li>
        ) : (
          scroll.start && (
            <li className="msg sys chat-start">
              {scroll.start === 'begin'
                ? 'Début de la conversation'
                : 'Les messages de plus de 30 jours ont été supprimés'}
            </li>
          )
        )}
        {shown.map((m, i) => {
          const period = marks[i]!.separator;
          return (
            <Fragment key={m.id}>
              {period && (
                <li className="chat-period">
                  <Divider label={PERIOD_LABELS[period]} />
                </li>
              )}
              {line(m, marks[i]!.time)}
            </Fragment>
          );
        })}
      </ScrollArea>
      {scroll.away && (
        <div className="to-bottom-anchor">
          <Pressable
            className={`to-bottom ${scroll.unread ? 'has-new' : ''}`}
            onClick={() => scroll.toBottom(true)}
            title={unreadTitle(scroll.unread)}
            aria-label="Revenir en bas du chat"
          >
            <Icon name="down" />
            {scroll.unread > 0 && <b>{unreadCount(scroll.unread)}</b>}
          </Pressable>
        </div>
      )}
      {reacting && (
        <EmojiPicker
          anchor={reacting.anchor}
          onPick={e => void react(reacting.id, e)}
          onClose={() => setReacting(null)}
        />
      )}
      {quote && <QuotePop id={quote.id} at={quote.at} custom={custom} />}
    </>
  );
}
