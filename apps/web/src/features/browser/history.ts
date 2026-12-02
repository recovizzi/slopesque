// The Navigateur's own stack of pages, behind Précédent and Suivant (openspec: add-browser-app, « Précédent et
// Suivant »; design.md, decision 14), without React: tested in history.test.ts. Never the tab's history: the panel is a
// frame of the visited page, history.back() would walk the joint session history (the page itself). An address opened
// by the app is pushed; a page the site goes to is pushed or replaces the current one as the browser itself did
// (tracking.ts: `moveOf`); a replacement to the entry before (or after) is a move: the tab's own Back moved the site.
// Kept in the app's memory: `readStack` checks what is read back.

export interface NavStack {
  readonly entries: readonly string[];
  /** The current entry's index; -1: none (no page opened). */
  readonly at: number;
}
/** How a page the site went to took its place: a new entry, the current one replaced, or a move in the tab's history. */
export type Move = 'push' | 'replace' | 'traverse';

export const MAX_ENTRIES = 50;
export const EMPTY_STACK: NavStack = { entries: [], at: -1 };

/** The stack of one page (none: empty). */
export const stackOf = (url: string | null): NavStack => (url ? { entries: [url], at: 0 } : EMPTY_STACK);
export const current = (s: NavStack): string | null => s.entries[s.at] ?? null;
export const canBack = (s: NavStack) => s.at > 0;
export const canForward = (s: NavStack) => s.at >= 0 && s.at < s.entries.length - 1;

/** One step back (-1) or forward (1); the same stack at an end. */
export function moveBy(s: NavStack, by: -1 | 1): NavStack {
  const at = s.at + by;
  return at < 0 || at >= s.entries.length ? s : { entries: s.entries, at };
}

/** A new page: the entries after the current one dropped (as a browser does); the current page again: nothing; the
 *  next entry itself: a step to it (the ones after kept). The oldest forgotten beyond MAX_ENTRIES. */
export function push(s: NavStack, url: string): NavStack {
  if (url === current(s)) return s;
  if (url === s.entries[s.at + 1]) return { entries: s.entries, at: s.at + 1 };
  const entries = [...s.entries.slice(0, s.at + 1), url].slice(-MAX_ENTRIES);
  return { entries, at: entries.length - 1 };
}

/** The current entry replaced (none yet: the first). */
export function replace(s: NavStack, url: string): NavStack {
  if (s.at < 0) return stackOf(url);
  if (url === current(s)) return s;
  return { entries: s.entries.map((e, i) => (i === s.at ? url : e)), at: s.at };
}

/** A page the site went to, as the browser took it: pushed, or (a replacement or a traversal) a move when it is the
 *  entry before or after, else the current one replaced. */
export function follow(s: NavStack, url: string, move: Move): NavStack {
  if (move === 'push') return push(s, url);
  if (url === current(s)) return s;
  if (url === s.entries[s.at - 1]) return moveBy(s, -1);
  if (url === s.entries[s.at + 1]) return moveBy(s, 1);
  return replace(s, url);
}

/** The stack read back from the app's memory: kept when sound, else none. */
export function readStack(v: unknown): NavStack {
  if (typeof v !== 'object' || v === null) return EMPTY_STACK;
  const { entries, at } = v as Partial<NavStack>;
  const sound =
    Array.isArray(entries) &&
    entries.length <= MAX_ENTRIES &&
    entries.every(e => typeof e === 'string' && e !== '') &&
    Number.isInteger(at) &&
    (entries.length === 0 ? at === -1 : at! >= 0 && at! < entries.length);
  return sound ? (v as NavStack) : EMPTY_STACK;
}
