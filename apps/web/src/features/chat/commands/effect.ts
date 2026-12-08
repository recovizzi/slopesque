// /effet (openspec: chat-activity, Effets visuels): an effect played for everyone — at a player's photo for some —, or
// the screamer: the picture waiting above the field, or an emoji written after it (`/effet screamer 😱`).
import type { EffectKind, MemberView } from '@slopesque/shared';
import { norm, say, send, type ArgSuggestion, type Command } from './registry';

/** Each effect, its aliases, whether it aims at a player (`maybe`: confetti in a player's colour if named). */
const EFFECT_LIST: { code: EffectKind; names: readonly string[]; label: string; aim: 'no' | 'maybe' | 'yes' }[] = [
  { code: 'firework', names: ['firework', 'fireworks', 'feu', 'feux', 'artifice'], label: "feu d'artifice", aim: 'no' },
  {
    code: 'confetti',
    names: ['confetti', 'confeti', 'confettis'],
    label: "confettis (à la couleur d'un joueur si tu le nommes)",
    aim: 'maybe',
  },
  { code: 'hit', names: ['hit', 'coup', 'poing'], label: 'un coup de poing sur sa photo', aim: 'yes' },
  { code: 'tomato', names: ['tomato', 'tomate'], label: 'une tomate sur sa photo', aim: 'yes' },
  { code: 'hammer', names: ['hammer', 'marteau'], label: 'un marteau sur sa photo', aim: 'yes' },
  {
    code: 'screamer',
    names: ['screamer'],
    label: 'une image, un sticker, un GIF ou un emoji, 1 s en grand',
    aim: 'no',
  },
];
const effectOf = (word: string) => EFFECT_LIST.find(x => x.names.includes(norm(word)));

/** `/effet tomato Léa`: the effect and the player aimed at (or what is wrong). */
export function parseEffect(
  arg: string,
  members: MemberView[],
): { kind: EffectKind; target: MemberView | null } | { error: string } {
  const [word = '', ...rest] = arg.trim().split(/\s+/),
    name = rest.join(' ');
  const e = effectOf(word);
  if (!e) return { error: `Effet inconnu : « ${word} ». Effets : ${EFFECT_LIST.map(x => x.code).join(', ')}.` };
  if (e.aim === 'no') return { kind: e.code, target: null };
  if (!name)
    return e.aim === 'yes'
      ? { error: `/effet ${e.code} vise un joueur : par exemple /effet ${e.code} ${members[0]?.name ?? 'Léa'}.` }
      : { kind: e.code, target: null };
  const n = norm(name),
    exact = members.filter(p => norm(p.name) === n),
    prefix = members.filter(p => norm(p.name).startsWith(n));
  const to = exact.length === 1 ? exact[0]! : !exact.length && prefix.length === 1 ? prefix[0]! : null;
  return to ? { kind: e.code, target: to } : { error: `Joueur inconnu : « ${name} ».` };
}

/** `/effet screamer 😱`: what follows « screamer », when it is an emoji (or a `:code:`), not a word. */
export function screamEmoji(arg: string): string | null {
  const e = arg.trim().split(/\s+/).slice(1).join(' ').trim();
  return e && !/[\p{L}\p{N}]/u.test(e.replace(/^:[a-z0-9_]+:$/, '')) ? e : null;
}

/** Every effect written out, as `/effet` alone says them: « /effet hit Léa », « /effet confetti (ou confetti Léa) ». */
const EXAMPLES = EFFECT_LIST.map(
  e => `/effet ${e.code}${e.aim === 'yes' ? ' Léa' : e.aim === 'maybe' ? ` (ou ${e.code} Léa)` : ''}`,
).join(', ');
const item = (label: string, hint: string, arg: string): ArgSuggestion => ({ label, hint, arg });

export const effect: Command = {
  id: 'effect',
  code: 'effet',
  names: ['effet', 'effect', 'effets'],
  hint: 'un effet chez tous : firework, confetti, hit, tomato, hammer, screamer',
  /** The effects as the first word is typed, then the players for one that aims at a photo. */
  suggest(arg, { members, me }) {
    const [word = '', ...rest] = arg.split(/\s+/),
      typing = rest.length === 0 && !/\s$/.test(arg);
    const e = effectOf(word);
    if (typing || !e)
      return EFFECT_LIST.filter(x => !norm(arg) || x.names.some(y => y.startsWith(norm(word)))).map(x =>
        item(x.code, x.label, `${x.code}${x.aim === 'no' ? '' : ' '}`),
      );
    if (e.aim === 'no') return [];
    const who = norm(rest.join(' '));
    if (members.some(p => norm(p.name) === who)) return [];
    return members
      .filter(p => norm(p.name).startsWith(who))
      .slice(0, 8)
      .map(p => item(p.name, p.id === me ? 'toi' : 'joueur', `${e.code} ${p.name}`));
  },
  read(arg, { members }) {
    if (!arg) return { complete: false, outcome: say(`Effets : ${EXAMPLES}.`) };
    const e = parseEffect(arg, members);
    if ('error' in e) return { complete: false, outcome: say(e.error) };
    if (e.kind === 'screamer') return { complete: true, outcome: { do: 'scream', emoji: screamEmoji(arg) } };
    return {
      complete: true,
      outcome: send('effect:send', { kind: e.kind, target: e.target?.id ?? null, picture: null }),
    };
  },
};
