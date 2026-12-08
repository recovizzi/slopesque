// A player's text, rendered by React (no HTML string): links (`.msg-link`, opened in a new tab), custom emoji
// (`CustomEmoji` pictures), standard emoji, mentions (`.msg-mention`: « @ » and the name in the player's colour,
// `--mention-color`; `is-me` when it names me, `is-gone` once the player is no longer in the room, `is-special` for
// « @everyone » and « @activity », in the accent colour), the rest as text.
// The segments come from lib/rich-text.ts parseRich. A fragment: the caller wraps it
// (`<span className="msg-caption"><RichText …/></span>`). `onLink(href, link)`: a plain click on a link (or Entrée on
// it) is its owner's — the chat offers where to open it —; a click with Ctrl, Maj, Alt or Méta, or the middle button,
// stays the browser's (a new tab).
import { Fragment, type MouseEvent } from 'react';
import { isPlainClick } from '../../lib/links';
import { parseRich, type RichOptions } from '../../lib/rich-text';
import { cls, cssVars } from '../cls';
import { colorOf } from '../primitives/Avatar';

export type RichTextProps = RichOptions & {
  text: string;
  /** A plain click on a link, its own (the browser's new tab not opened). */
  onLink?: (href: string, link: HTMLAnchorElement) => void;
};

/** A room's custom emoji, a picture in the line: `name` says it (its alt and its title, `:name:`); without it the
 *  picture is decoration. Its size follows the text: `--emoji-size` (1.5em), `--emoji-align` (-0.4em), set on the
 *  owner's own class. */
export function CustomEmoji({ url, name }: { url: string; name?: string }) {
  const said = name === undefined ? undefined : `:${name}:`;
  return <img className="emoji-custom" src={url} alt={said ?? ''} title={said} draggable={false} />;
}

export function RichText({ text, onLink, ...o }: RichTextProps) {
  return (
    <>
      {parseRich(text, o).map((s, i) =>
        s.kind === 'link' ? (
          <a
            key={i}
            className="msg-link"
            href={s.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            title={s.href}
            onClick={
              onLink &&
              ((e: MouseEvent<HTMLAnchorElement>) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                onLink(s.href, e.currentTarget);
              })
            }
          >
            {s.text}
          </a>
        ) : s.kind === 'custom' ? (
          <CustomEmoji key={i} url={s.url} name={s.name} />
        ) : s.kind === 'mention' ? (
          <span
            key={i}
            className={cls('msg-mention', s.me && 'is-me', s.special ? 'is-special' : s.hue === null && 'is-gone')}
            style={cssVars({ 'mention-color': s.hue === null ? null : colorOf(s.hue) })}
          >
            @{s.name}
          </span>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}
