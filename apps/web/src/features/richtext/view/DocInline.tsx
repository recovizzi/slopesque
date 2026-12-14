// A document's line rendered by React (openspec: add-richtext-app, design decision 8): its texts with their marks
// (bold, italic, underline, strike, code, a bundled font: `.rt-font`, a link: `.rt-link`, a plain click its owner's —
// the chat's link menu), each
// text through RichText (the room's emoji, an address written out, a standard emoji's code) except in code, its line
// breaks, its mentions (RichText's, the member's current name in his colour, marked when it names me). Never HTML.
import { Fragment, type ReactNode } from 'react';
import { isSpecialMention } from '@slopesque/shared/syntax';
import { mentionTargets, type DocInline, type DocMark, type MemberView } from '@slopesque/shared';
import { RichText } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { isPlainClick } from '../../../lib/links';
import type { MentionMark } from '../../../lib/rich-text';
import { bundledFamily } from '../fonts';

/** What a document's rendering reads of the room and of its message. */
export interface DocContext {
  members: ReadonlyMap<string, MemberView>;
  /** My account's id. */
  me: string;
  custom: CustomEmoji[];
  /** The message is mine (a special mention of it doesn't mark me). */
  mine: boolean;
  /** The participants frozen for its « @activity ». */
  participants: readonly string[];
  /** A plain click on a link (the chat's menu: Navigateur or new tab). */
  onLink?: (href: string, link: HTMLAnchorElement) => void;
  /** A click on a picture (the image viewer): its media's index in the document. */
  onPicture?: (index: number) => void;
}

/** A mention as RichText shows it: the member's current name and hue (the name written when he left), or the word. */
function mentionMark(id: string, label: string, c: DocContext): MentionMark {
  const len = label.length + 1;
  if (isSpecialMention(id)) {
    const me = !c.mine && mentionTargets({ special: id, at: 0, len }, c.me, c.participants);
    return { at: 0, len, name: id, hue: null, special: true, me };
  }
  const who = c.members.get(id);
  return { at: 0, len, name: who?.name || label, hue: who ? who.hue : null, me: id === c.me };
}

/** A text's marks around it, the link outermost. */
function marked(node: ReactNode, marks: readonly DocMark[], c: DocContext): ReactNode {
  let n = node;
  for (const m of marks)
    if (m.type === 'code') n = <code className="rt-code">{n}</code>;
    else if (m.type === 'strike') n = <s>{n}</s>;
    else if (m.type === 'underline') n = <u>{n}</u>;
    else if (m.type === 'italic') n = <em>{n}</em>;
    else if (m.type === 'bold') n = <strong>{n}</strong>;
    else if (m.type === 'font')
      n = (
        <span className="rt-font" style={{ fontFamily: bundledFamily(m.attrs.key) }}>
          {n}
        </span>
      );
  const link = marks.find(m => m.type === 'link');
  if (link?.type !== 'link') return n;
  const href = link.attrs.href;
  return (
    <a
      className="rt-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      title={href}
      onClick={e => {
        if (!c.onLink || !isPlainClick(e)) return;
        e.preventDefault();
        c.onLink(href, e.currentTarget);
      }}
    >
      {n}
    </a>
  );
}

export function DocInlines({ content, c }: { content: readonly DocInline[]; c: DocContext }) {
  return (
    <>
      {content.map((x, i) => {
        if (x.type === 'hardBreak') return <br key={i} />;
        if (x.type === 'mention')
          return <RichText key={i} text={`@${x.attrs.label}`} mentions={[mentionMark(x.attrs.id, x.attrs.label, c)]} />;
        const code = x.marks.some(m => m.type === 'code'),
          link = x.marks.some(m => m.type === 'link');
        const text = code ? x.text : <RichText text={x.text} custom={c.custom} links={!link} onLink={c.onLink} />;
        return <Fragment key={i}>{marked(text, x.marks, c)}</Fragment>;
      })}
    </>
  );
}
