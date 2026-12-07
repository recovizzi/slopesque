// The Stickers et emoji app's rules without a view (openspec add-stickers-app): the orders of a tab (design decision 8),
// the search of the emoji, who added or changed a picture, the size a picture is kept at, and the review list's checks
// (each name, the places left in the library).
import { LIBRARY_LIMITS, type LibraryItem, type MemberView } from '@slopesque/shared';
import { EMOJI_NAME } from '@slopesque/shared/syntax';
import type { Picked } from '../../lib/image-file';
import type { LibraryTab } from './open';

export type Order = 'new' | 'old' | 'az' | 'za' | 'gif' | 'still';
/** The orders of each tab (a sticker has no name), the default first. */
export const ORDERS: Record<LibraryTab, readonly Order[]> = {
  stickers: ['new', 'old', 'gif', 'still'],
  emoji: ['new', 'old', 'az', 'za', 'gif', 'still'],
};
export const ORDER_LABEL: Record<Order, string> = {
  new: 'Plus récents d’abord',
  old: 'Plus anciens d’abord',
  az: 'Nom, de A à Z',
  za: 'Nom, de Z à A',
  gif: 'GIF d’abord',
  still: 'Images fixes d’abord',
};
/** The order's name on the sort button. */
export const ORDER_SHORT: Record<Order, string> = {
  new: 'Récents',
  old: 'Anciens',
  az: 'A → Z',
  za: 'Z → A',
  gif: 'GIF',
  still: 'Fixes',
};
export type Sorts = Record<LibraryTab, Order>;
export const FIRST_SORTS: Sorts = { stickers: 'new', emoji: 'new' };

type Sortable = LibraryItem & { name?: string };
/** The pictures in `order`: by the date they were added, by name, or by format (each group the newest first). */
export function sortLibrary<T extends Sortable>(items: readonly T[], order: Order): T[] {
  const newest = (a: T, b: T) => b.at - a.at || (a.id < b.id ? -1 : 1);
  const byName = (a: T, b: T) => ((a.name ?? '') < (b.name ?? '') ? -1 : (a.name ?? '') > (b.name ?? '') ? 1 : 0);
  const cmp: Record<Order, (a: T, b: T) => number> = {
    new: newest,
    old: (a, b) => -newest(a, b),
    az: (a, b) => byName(a, b) || newest(a, b),
    za: (a, b) => byName(b, a) || newest(a, b),
    gif: (a, b) => Number(b.animated) - Number(a.animated) || newest(a, b),
    still: (a, b) => Number(a.animated) - Number(b.animated) || newest(a, b),
  };
  return [...items].sort(cmp[order]);
}

/** What is searched in the emoji's names: lower case, without the colons typed around a name. */
export const searchText = (q: string) => q.trim().toLowerCase().replace(/:/g, '');
/** The emoji whose name holds the search. */
export const searchEmoji = <T extends { name: string }>(list: readonly T[], q: string) => {
  const s = searchText(q);
  return s ? list.filter(e => e.name.includes(s)) : [...list];
};

// ------------------------------------------------------------------ who, when
/** A player's name as the sheet says it: « toi », or « un ancien joueur » for an account gone. */
export function whoName(id: string | null, members: readonly Pick<MemberView, 'id' | 'name'>[], me: string) {
  if (id && id === me) return 'toi';
  return members.find(m => m.id === id)?.name ?? 'un ancien joueur';
}
const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }),
  DAY_YEAR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
/** « 2 déc. » (its year too when it is not this one). */
export const dayOf = (at: number, now = Date.now()) =>
  (new Date(at).getFullYear() === new Date(now).getFullYear() ? DAY : DAY_YEAR).format(at);

/** Added by someone else than me (a confirmation says so before a change for the whole room). */
export const notMine = (it: LibraryItem, me: string) => it.by !== me;
/** « Cet emoji a été ajouté par Léa (et modifié par Tom), pas par toi. » */
export function othersLine(tab: LibraryTab, it: LibraryItem, members: readonly MemberView[], me: string) {
  const by = whoName(it.by, members, me),
    changed = it.updatedBy ? ` (et modifié par ${whoName(it.updatedBy, members, me)})` : '';
  return `${tab === 'emoji' ? 'Cet emoji' : 'Ce sticker'} a été ajouté par ${by}${changed}, pas par toi.`;
}

// ------------------------------------------------------------------ sizes
/** The largest side a picture is kept at (the server's: media/formats.ts). */
export const KEPT_SIDE: Record<LibraryTab, number> = { stickers: 320, emoji: 128 };
/** The size a picture of `w` × `h` is kept at, never enlarged. */
export function keptSize(w: number, h: number, side: number) {
  const k = Math.min(1, side / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
/** « 76 Ko », « 1,4 Mo ». */
export function weight(bytes: number) {
  if (bytes < 1000 * 1000) return `${Math.max(1, Math.round(bytes / 1000))} Ko`;
  return `${(bytes / 1000 / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
}

// ------------------------------------------------------------------ the review list
/** A file in the review list: as it was read, what it becomes, its name (an emoji), sent too (a sticker). */
export interface Pending extends Picked {
  key: number;
  kind: LibraryTab;
  name: string;
  send: boolean;
  /** Refused by the server at the last try (the list full, a name taken meanwhile): said on its card. */
  failed: string;
}

/** What is wrong with an emoji's name, or '' (the server's rule `[a-z0-9_]{2,24}`, free in the room: `taken`). */
export function emojiNameProblem(name: string, taken: readonly string[]): string {
  if (!EMOJI_NAME.test(name)) return 'De 2 à 24 caractères : minuscules sans accent, chiffres et _.';
  if (taken.includes(name)) return `« ${name} » est déjà le nom d’un emoji du salon : choisis-en un autre.`;
  return '';
}

/** What is wrong with an emoji's name in the review list, or ''. `taken`: the room's names. */
export function nameProblem(p: Pending, list: readonly Pending[], taken: readonly string[]) {
  if (p.kind !== 'emoji') return '';
  const own = emojiNameProblem(p.name, taken);
  if (own) return own;
  if (list.some(o => o !== p && o.kind === 'emoji' && o.name === p.name))
    return `« ${p.name} » est déjà pris par une autre image de la liste.`;
  return '';
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const NOUN: Record<LibraryTab, [string, string]> = { stickers: ['sticker', 'stickers'], emoji: ['emoji', 'emoji'] };

/** Why the list can't go for lack of room in the library (« 1 place libre : retire 2 stickers de la liste »), or ''. */
export function overLimit(list: readonly Pending[], have: Record<LibraryTab, number>) {
  for (const tab of ['stickers', 'emoji'] as const) {
    const free = Math.max(0, LIBRARY_LIMITS[tab] - have[tab]),
      want = list.filter(p => p.kind === tab).length;
    if (want <= free) continue;
    const places = free ? plural(free, 'place libre', 'places libres') : 'Plus aucune place libre';
    return `${places} : retire ${plural(want - free, ...NOUN[tab])} de la liste`;
  }
  return '';
}

/** « 1 sticker, 2 emoji · pour tout le salon ». */
export function summary(list: readonly Pending[]) {
  const s = list.filter(p => p.kind === 'stickers').length,
    e = list.length - s;
  const parts = [s && plural(s, ...NOUN.stickers), e && plural(e, ...NOUN.emoji)].filter(Boolean);
  return `${parts.join(', ')} · pour tout le salon`;
}

/** The files a paste gives: its images, unless the clipboard holds text too (it is then pasted as text). */
export function pastedImages(data: { files: ArrayLike<File>; getData(type: string): string }): File[] {
  if (data.getData('text/plain').trim()) return [];
  return [...Array.from(data.files)].filter(f => f.type.startsWith('image/'));
}
