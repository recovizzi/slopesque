// A published book's line in the chat (chat/messages/lines.ts; book-publish « La carte d'un livre dans le chat »): a
// player's message whose bubble is the book's card, as the server writes it and keeps it — its cover, its title,
// « Tata Léa · 24 pages », how long it stays online (« En ligne jusqu'au 18 janv. »; at three days or less, in the
// waiting tone of the book's library, « Encore 2 jours en ligne », then « Dernier jour en ligne »), « Lire » (the chat's
// menu of a link: the Navigateur or a new tab) and « Copier le lien ». Offline — the server says so, or its end has
// passed by the server's clock, counted here —: no cover, its title greyed, « Ce livre n'est plus en ligne. », nothing
// to open nor copy. Quoted: « Livre · titre » (the message's text is the title). Light: it loads with the panel.
import type { BookCardView } from '@slopesque/shared';
import { useServerNow } from '../../app/clock';
import { Badge, Button, cls, Icon, Panel } from '../../design';
import { registerChatLine, type BodyContext } from '../chat/messages/lines';
import { CopyLink } from './CopyLink';
import { shortDay } from './dates';

const DAY = 86_400_000;
/** From how many days left the card warns that the book goes offline. */
const SOON_DAYS = 3;
export const OFFLINE = 'Ce livre n’est plus en ligne.';

/** What the card says of how long the book stays online (null: offline). */
export function onlineWords(b: BookCardView, now: number): { soon: boolean; text: string } | null {
  if (b.offline || now >= b.until) return null;
  const days = Math.ceil((b.until - now) / DAY);
  if (days > SOON_DAYS) return { soon: false, text: `En ligne jusqu’au ${shortDay(new Date(b.until))}` };
  return { soon: true, text: days <= 1 ? 'Dernier jour en ligne' : `Encore ${days} jours en ligne` };
}

export function BookChatCard({ b, onLink }: { b: BookCardView; onLink: BodyContext['onLink'] }) {
  const now = useServerNow(60_000);
  const online = onlineWords(b, now);
  return (
    <Panel pad="sm" className={cls('bk-chat-card', !online && 'is-offline')}>
      <div className="bk-chat-row">
        {online && b.cover ? (
          <img className="bk-chat-cover" src={b.cover} alt={`Couverture de « ${b.title} »`} draggable={false} />
        ) : (
          <span className="bk-chat-cover is-empty" aria-hidden>
            <Icon name="book" size={28} />
          </span>
        )}
        <span className="bk-chat-info">
          <strong className="bk-chat-title">{b.title}</strong>
          <span className="bk-chat-meta">
            {b.author} · {b.pageCount} pages
          </span>
          {online ? (
            <Badge tone={online.soon ? 'wait' : 'ok'} icon={online.soon ? 'clock' : 'globe'}>
              {online.text}
            </Badge>
          ) : (
            <span className="bk-chat-gone">{OFFLINE}</span>
          )}
        </span>
      </div>
      {online && (
        <div className="bk-chat-actions">
          <Button size="sm" icon="bookOpen" onClick={e => onLink(b.url, e.currentTarget)}>
            Lire
          </Button>
          <CopyLink url={b.url} quiet />
        </div>
      )}
    </Panel>
  );
}

registerChatLine('book', {
  body: {
    className: 'has-book',
    render: (m, c) => (m.data?.book ? <BookChatCard b={m.data.book} onLink={c.onLink} /> : null),
  },
  quote: 'Livre',
});
