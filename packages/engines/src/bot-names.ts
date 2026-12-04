// The robots' names at the card table (openspec: add-decks-app, « Un jeu de noms de robots »): Slopesque's own (the
// « Classique » set), and the rule of a player's set — 10 names, filled, 12 characters at most, all different (case
// and the spaces around left aside). The panel says each name's problem on its pill; the server refuses a set that
// has one.

/** Slopesque's robots, the « Classique » set (a new set starts with them). */
export const DEFAULTS = [
  'Boulon',
  'Biscotte',
  'Pixel',
  'Nougat',
  'Gaston',
  'Clafoutis',
  'Pépin',
  'Tic-Tac',
  'Zinzin',
  'Grelot',
] as const;
/** The names of a set. */
export const COUNT = 10;
/** A name, at most (once cleaned): about what a seat's pill shows whole at 780 px (a Tarot at 4: ≈ 88 px of bold
 *  12 px); narrower pills cut it with « … » as any name. */
export const MAX = 12;

/** A name as it is kept: no space around it, a single space between its words. */
export const clean = (name: string) => name.trim().replace(/\s+/g, ' ');
/** Two names are the same when they are once cleaned, the case left aside. */
const key = (name: string) => clean(name).toLocaleLowerCase('fr');

export type Problem = 'empty' | 'long' | 'twin';
/** What is wrong with each name (null: nothing); a twin is the later of two same names. */
export function problems(names: readonly string[]): (Problem | null)[] {
  const seen = new Set<string>();
  return names.map(n => {
    const k = key(n);
    if (!k) return 'empty';
    if (clean(n).length > MAX) return 'long';
    if (seen.has(k)) return 'twin';
    seen.add(k);
    return null;
  });
}
/** A set the table can use: COUNT names without a problem. */
export const valid = (names: readonly string[]) => names.length === COUNT && problems(names).every(p => !p);
