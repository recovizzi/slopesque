// A message's text as segments, for <RichText> (design/composites/RichText.tsx) — never as HTML: plain text (rendered as text by
// React, « <b> » included), links (findLinks: a known domain or http(s)://), the room's custom emoji (`:name:`, shown
// as their picture) and, when a lookup is given, standard emoji still written as a `:code:` (`:rire:` → 😂).
// The order of the old HTML helpers is kept (links first, then the emoji in the text between them). Mentions
// (openspec: add-mentions) come before all: their place in the text is given, resolved by the caller (the member's
// current name and hue), and the text between them is parsed as above. In a quote they are plain text (the current
// name, no colour: `plainMentions`). Literal ranges (a system line's `data.literal`, openspec: add-stickers-app: the
// names of an emoji renamed or deleted) are plain text too, never an emoji nor a link.
import { findLinks } from '@slopesque/engines';
import { emojiCodes } from '@slopesque/shared/syntax';

type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'emoji'; text: string; code: string }
  | { kind: 'custom'; name: string; url: string }
  | { kind: 'mention'; name: string; hue: number | null; me: boolean; special?: true };

/** A mention resolved for the view: its place in the text (`at`, `len`: « @ » and the name written), the name to
 *  show (the member's current name, or the one written when he is gone) and his hue (null: no longer in the room);
 *  `special`: « @everyone » or « @activity » (no player, the accent colour). */
export interface MentionMark {
  at: number;
  len: number;
  name: string;
  hue: number | null;
  me?: boolean;
  special?: boolean;
}

export interface RichOptions {
  /** The room's custom emoji. */
  custom?: readonly { name: string; url: string }[];
  /** Links found and made clickable (default true; false for a reaction, a quote…). */
  links?: boolean;
  /** A standard emoji's `:code:` → the emoji (lib/emoji.ts, once its codes are loaded). */
  codes?: (code: string) => string | undefined;
  /** The mentions in the text, in order, not overlapping (features/chat/model.ts mentionMarks). */
  mentions?: readonly MentionMark[];
  /** The mentions as plain text, « @ » and the name given, with no colour nor mark (a quote). */
  plainMentions?: boolean;
  /** Ranges of the text shown as they are written (`text.slice(at, at + len)`): no emoji, no link. */
  literal?: readonly { at: number; len: number }[];
}

const CUSTOM = emojiCodes(); // a custom emoji's code (the shared syntax)
const CODE = /:([a-z0-9_+-]{1,40}):/g; // a standard emoji's code

/** `re`'s matches in `text` that `pick` turns into a segment; the rest stays text (a match not picked too). */
function scan(
  text: string,
  re: RegExp,
  pick: (m: RegExpMatchArray) => Segment | null,
  out: Segment[],
  rest: (t: string) => void,
) {
  let at = 0;
  for (const m of text.matchAll(re)) {
    const s = pick(m);
    if (!s) continue;
    if (m.index! > at) rest(text.slice(at, m.index));
    out.push(s);
    at = m.index! + m[0].length;
  }
  if (at < text.length) rest(text.slice(at));
}

export function parseRich(text: string, o: RichOptions = {}): Segment[] {
  const marks = [...(o.mentions ?? []), ...(o.literal ?? []).map(r => ({ at: r.at, len: r.len, literal: true }))];
  if (!marks.length) return parseText(text, o);
  const out: Segment[] = [];
  const plain = (t: string) => {
    const last = out.at(-1);
    if (last?.kind === 'text') last.text += t;
    else out.push({ kind: 'text', text: t });
  };
  let at = 0;
  for (const m of marks.sort((a, b) => a.at - b.at)) {
    if (m.at < at || m.at + m.len > text.length) continue; // overlapping, or past the text: left as text
    if (m.at > at) out.push(...parseText(text.slice(at, m.at), o));
    if ('literal' in m) plain(text.slice(m.at, m.at + m.len));
    else if (o.plainMentions) plain(`@${m.name}`);
    else out.push({ kind: 'mention', name: m.name, hue: m.hue, me: !!m.me, ...(m.special ? { special: true } : {}) });
    at = m.at + m.len;
  }
  if (at < text.length) out.push(...parseText(text.slice(at), o));
  return out;
}

function parseText(text: string, o: RichOptions): Segment[] {
  const out: Segment[] = [];
  const byName = new Map((o.custom ?? []).map(c => [c.name, c]));
  const plain = (t: string) => {
    const last = out.at(-1);
    if (last?.kind === 'text') last.text += t;
    else out.push({ kind: 'text', text: t });
  };
  const codes = (t: string) =>
    o.codes
      ? scan(
          t,
          CODE,
          m => {
            const e = o.codes!(m[1]!);
            return e ? { kind: 'emoji', text: e, code: m[1]! } : null;
          },
          out,
          plain,
        )
      : plain(t);
  const emoji = (t: string) =>
    byName.size
      ? scan(
          t,
          CUSTOM,
          m => {
            const c = byName.get(m[1]!);
            return c ? { kind: 'custom', name: c.name, url: c.url } : null;
          },
          out,
          codes,
        )
      : codes(t);
  if (o.links === false) {
    emoji(text);
    return out;
  }
  let at = 0;
  for (const l of findLinks(text)) {
    if (l.start > at) emoji(text.slice(at, l.start));
    out.push({ kind: 'link', text: l.text, href: l.href });
    at = l.end;
  }
  if (at < text.length) emoji(text.slice(at));
  return out;
}

/** Where the room's custom emoji stand in a text being written (the chat's field, openspec add-stickers-app « Emoji
 *  personnalisés dans le champ du chat »): each `:name:` of the room outside the links, as a message shows them. */
export function customEmojiSpans(text: string, custom: readonly { name: string; url: string }[]) {
  const out: { at: number; len: number; src: string }[] = [];
  if (!custom.length) return out;
  const byName = new Map(custom.map(c => [c.name, c.url]));
  const scanFrom = (start: number, end: number) => {
    for (const m of text.slice(start, end).matchAll(CUSTOM)) {
      const src = byName.get(m[1]!);
      if (src) out.push({ at: start + m.index, len: m[0].length, src });
    }
  };
  let at = 0;
  for (const l of findLinks(text)) {
    scanFrom(at, l.start);
    at = l.end;
  }
  scanFrom(at, text.length);
  return out;
}
