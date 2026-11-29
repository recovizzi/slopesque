// A player's text, rendered by React (no HTML string): links (`.msg-link`, opened in a new tab), custom emoji
// (`.emoji-custom` pictures), standard emoji, mentions (`.msg-mention`: « @ » and the name in the player's colour,
// `--mention-color`; `is-me` when it names me, `is-gone` once the player is no longer in the room, `is-special` for
// « @everyone » and « @activity », in the accent colour), the rest as text.
// The segments come from lib/rich-text.ts parseRich. A fragment: the caller wraps it
// (`<span className="msg-caption"><RichText …/></span>`).
import { Fragment } from 'react';
import { parseRich, type RichOptions } from '../../lib/rich-text';
import { cls, cssVars } from '../cls';
import { colorOf } from '../primitives/Avatar';

export type RichTextProps = RichOptions & { text: string };

export function RichText({ text, ...o }: RichTextProps) {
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
          >
            {s.text}
          </a>
        ) : s.kind === 'custom' ? (
          <img
            key={i}
            className="emoji-custom"
            src={s.url}
            alt={`:${s.name}:`}
            title={`:${s.name}:`}
            draggable={false}
          />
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
