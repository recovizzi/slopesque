// A room's custom emoji renamed (openspec: add-stickers-app, design decision 4): the server rewrites its uses in the
// messages, `:old:` becoming `:new:`, read as the chat reads them (CUSTOM_CODE, left to right, as lib/rich-text.ts
// does) — never inside a protected range: a mention (`data.mentions`) or a name a system line keeps as plain text
// (`data.literal`: « Léa a renommé :ouf: en :pfiou: » names the emoji literally, never its picture, decision 6). The
// ranges after a rewritten name move with it. Pure.
import { emojiCodes } from './syntax.js';

/** A custom emoji's name, as the chat reads `:name:` in a text (lib/rich-text.ts, the protocol's emoji names). */
const CUSTOM_CODE = emojiCodes();

/** A range of a message's text: `text.slice(at, at + len)`. */
export interface TextRange {
  at: number;
  len: number;
}

/** The ranges a system line shows as plain text (its `data.literal`): well-formed ones only, in order. */
export function literalsOf(data: unknown): TextRange[] {
  const list = (data as { literal?: unknown } | null | undefined)?.literal;
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (r): r is TextRange =>
        !!r &&
        Number.isInteger((r as TextRange).at) &&
        Number.isInteger((r as TextRange).len) &&
        (r as TextRange).at >= 0 &&
        (r as TextRange).len > 0,
    )
    .map(r => ({ at: r.at, len: r.len }))
    .sort((a, b) => a.at - b.at);
}

/** A text made of parts, the `literal` ones kept as their own ranges: an announcement and its `data.literal`. */
export function withLiterals(parts: readonly (string | { literal: string })[]) {
  let text = '';
  const literal: TextRange[] = [];
  for (const p of parts) {
    if (typeof p === 'string') text += p;
    else {
      literal.push({ at: text.length, len: p.literal.length });
      text += p.literal;
    }
  }
  return { text, literal };
}

/** `text` with each `:from:` outside the `kept` ranges written `:to:`, and every range moved as the text around it
 *  grew or shrank (a range keeps its identity: `ranges[i]` is the same object's new place). Null: nothing to rewrite. */
export function renameEmojiIn<R extends TextRange>(
  text: string,
  from: string,
  to: string,
  ranges: readonly R[],
): { text: string; ranges: R[] } | null {
  if (from === to) return null;
  const inside = (at: number, end: number) => ranges.some(r => at < r.at + r.len && r.at < end);
  const hits: number[] = [];
  for (const m of text.matchAll(CUSTOM_CODE))
    if (m[1] === from && !inside(m.index, m.index + m[0].length)) hits.push(m.index);
  if (!hits.length) return null;
  const grow = to.length - from.length;
  let out = '',
    last = 0;
  for (const at of hits) {
    out += `${text.slice(last, at)}:${to}:`;
    last = at + from.length + 2;
  }
  out += text.slice(last);
  const moved = ranges.map(r => ({ ...r, at: r.at + grow * hits.filter(h => h < r.at).length }));
  return { text: out, ranges: moved };
}
