// Emoji without DOM: the `:code:` of every emoji (src/emoji-fr.json, made by scripts/shortcodes.mjs: `:rire:` 😂,
// `:yes:` 👍…) and their suggestions, the chat's commands in the same list, the custom emoji of a room (`:name:` in a
// message, shown as their picture by <RichText>) and the recent reactions of a player. The picker (the web component)
// and the suggestions' list are the chat's: features/chat/emoji/, features/chat/composer/Suggestions.tsx.
// See openspec/changes/define-game-concept/specs/chat-activity/spec.md.
import { EMOJI_CODE, emojiCodes } from '@slopesque/shared/syntax';
import dataSource from '../emoji-fr.json?url';

/** An emoji added to the game by a player, for everyone (kept with the game, purged with it). */
export interface CustomEmoji {
  name: string;
  url: string;
  by: string;
}

export const THUMBS_UP = '\u{1F44D}\u{FE0F}'; // as in the picker's data (with VS16), so both give the same reaction
export const DEFAULT_REACTIONS = [THUMBS_UP, '😂', '😢', '😡']; // thumbs up, laughing, tear, anger
const RECENT_REACTIONS = 4;
/** A reaction used goes first; the oldest drops out of the four. */
export const pushRecent = (list: string[], e: string) => [e, ...list.filter(x => x !== e)].slice(0, RECENT_REACTIONS);

/** A name for a custom emoji from a file name: lower case, no accents, `_` between words, free in the game. */
export function suggestName(file: string, taken: string[]) {
  const base =
    file
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20) || 'emoji';
  const name = base.length < 2 ? `${base}_e` : base;
  if (!taken.includes(name)) return name;
  for (let i = 2; ; i++) if (!taken.includes(`${name}_${i}`)) return `${name}_${i}`;
}

// ------------------------------------------------------------------ :codes:
interface Code {
  code: string;
  emoji: string;
}
const codes: Code[] = [];
const byCode = new Map<string, string>(),
  firstCode = new Map<string, string>();
let loading: Promise<void> | null = null;

/** The codes of every emoji (the picker's data file, fetched once). */
export function loadCodes() {
  loading ??= fetch(dataSource)
    .then(r => r.json())
    .then((data: { emoji: string; shortcodes?: string[] }[]) => {
      for (const e of data)
        for (const code of e.shortcodes ?? []) {
          codes.push({ code, emoji: e.emoji });
          byCode.set(code, e.emoji);
          if (!firstCode.has(e.emoji)) firstCode.set(e.emoji, code);
        }
    })
    .catch(() => {
      loading = null;
    });
  return loading;
}

/** The main `:code:` of an emoji (`rire` for 😂), or of a custom one. */
export const codeOf = (e: string) => (e.startsWith(':') ? e.slice(1, -1) : (firstCode.get(e) ?? ''));

const CODE = /:([a-z0-9_+-]{1,40}):/g;
/** A message as sent: every `:code:` of a standard emoji becomes the emoji; the game's custom `:name:` stay (shown as
 *  their image), as does an unknown code. */
export function expandCodes(text: string, custom: CustomEmoji[]) {
  const mine = new Set(custom.map(c => c.name));
  return text.replace(CODE, (m, c: string) => (mine.has(c) ? m : (byCode.get(c) ?? m)));
}

/** A line of the suggestions above the field: an emoji (`emoji`, or a custom one's `url`), a chat command (`cmd`:
 *  what it does), one of its arguments (`arg`; `fill`: the message once chosen), or a member to mention (`who`; his
 *  name in `code`). */
export interface Suggestion {
  code: string;
  emoji?: string;
  url?: string;
  cmd?: string;
  fill?: string;
  arg?: boolean;
  /** Taken, it runs its command at once (« menu » of /activity): no second Entrée. */
  run?: boolean;
  who?: { id: string; hue: number; photo: string | null };
  /** A special mention (« @everyone », « @activity »): its meaning, shown as its hint. */
  special?: string;
}
/** The text before the caret with its trailing `:par` replaced by the suggestion taken: a standard emoji is written
 *  itself (« :rir » → 😂), a custom one stays its `:name: ` (it is shown as its picture). */
export function applyEmojiSuggestion(before: string, s: Suggestion) {
  return before.replace(/:([a-z0-9_+-]*)$/, s.emoji ?? `:${s.code}: `);
}
/** Emoji whose code starts with (then contains) what is typed after ":", the game's first; one line per emoji. */
export function suggest(q: string, custom: CustomEmoji[], limit = 6): Suggestion[] {
  const out: Suggestion[] = [],
    seen = new Set<string>();
  const push = (s: Suggestion, key: string) => {
    if (!seen.has(key) && out.length < limit) {
      seen.add(key);
      out.push(s);
    }
  };
  for (const c of custom) if (c.name.startsWith(q)) push({ code: c.name, url: c.url }, `:${c.name}:`);
  const exact = byCode.get(q);
  if (exact) push({ code: q, emoji: exact }, exact);
  const starts = codes.filter(c => c.code.startsWith(q)).sort((a, b) => a.code.length - b.code.length);
  for (const c of starts) push({ code: c.code, emoji: c.emoji }, c.emoji);
  for (const c of codes) if (out.length < limit && c.code.includes(q)) push({ code: c.code, emoji: c.emoji }, c.emoji);
  return out;
}

const PICTURE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;
/** The text is a single emoji and nothing else (spaces around it): that emoji — a standard one (one grapheme, its
 *  `:code:` already written as the emoji: expandCodes), or one of the room's `:name:` —, else null (openspec:
 *  add-image-viewer: a single emoji sent from the image viewer is a reaction). */
export function singleEmoji(text: string, custom: CustomEmoji[]) {
  const t = text.trim(),
    mine = t.match(EMOJI_CODE);
  if (mine) return custom.some(c => c.name === mine[1]) ? t : null;
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)];
  return graphemes.length === 1 && PICTURE.test(t) ? t : null;
}

/** A message of only emoji, this many at most, shows them large (openspec: add-stickers-app, « Grands emoji »: one,
 *  two or three). */
export const BIG_EMOJI_MAX = 3;
/** The text is only emoji — standard ones (a grapheme each), the room's `:name:` —, spaces aside, from one to
 *  BIG_EMOJI_MAX of them: shown large. */
export function bigEmoji(text: string, custom: readonly { name: string }[]) {
  const names = new Set(custom.map(c => c.name));
  let n = 0;
  const rest = text.replace(emojiCodes(), (m, name: string) => (names.has(name) ? (n++, ' ') : m));
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(rest)) {
    if (!segment.trim()) continue;
    if (!PICTURE.test(segment)) return false;
    n++;
  }
  // counted once all are seen: the room's emoji, replaced first, count too (four of them only: as usual)
  return n > 0 && n <= BIG_EMOJI_MAX;
}
