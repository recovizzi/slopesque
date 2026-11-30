// /credit-social (openspec: chat-activity, Crédit social): the window (on a player, or the list), or the credit given
// or taken at once, written out (`/credit-social Léa +100`, `+ 100`, `-20`). Never to myself.
import type { MemberView } from '@slopesque/shared';
import { norm, say, send, type ArgSuggestion, type Command, type CommandOutcome } from './registry';

/** `/credit-social Léa +100` (or `+ 100`, `-20`): the player and the change; a name alone: the player only. */
export function parseCredit(
  arg: string,
  members: MemberView[],
): { to: MemberView | null; delta: number | null; name: string } {
  const m = arg.trim().match(/^(.*?)\s*([+\-−])\s*(\d{1,4})$/);
  const name = (m ? m[1]! : arg).trim(),
    delta = m ? (m[2] === '+' ? 1 : -1) * Number(m[3]) : null;
  const n = norm(name),
    exact = members.filter(p => norm(p.name) === n),
    prefix = members.filter(p => norm(p.name).startsWith(n));
  return {
    to: exact.length === 1 ? exact[0]! : !exact.length && prefix.length === 1 && n ? prefix[0]! : null,
    delta,
    name,
  };
}

const item = (label: string, hint: string, arg: string): ArgSuggestion => ({ label, hint, arg });
const open = (to: string | null): CommandOutcome => ({ do: 'open', window: { kind: 'credit', to } });

export const credit: Command = {
  id: 'credit',
  code: 'credit-social',
  names: ['credit social', 'credit', 'creditsocial', 'credit score'],
  hint: 'donner ou retirer du crédit social à un joueur (/credit-social Léa +100)',
  /** Another player in the room: never to myself (the server's SocialCredit.give). */
  when: ({ members, me }) =>
    members.some(p => p.id !== me) ? null : '/credit-social sert avec un autre joueur : tu es seul dans le salon.',
  /** The other players as the name is typed, then values for the one written out. */
  suggest(arg, { members, me }) {
    const others = members.filter(p => p.id !== me),
      c = parseCredit(arg, others),
      done = /\s$/.test(arg);
    if (c.delta !== null) return [];
    const exact = others.find(p => norm(p.name) === norm(arg));
    if (exact && done)
      return ['+10', '+50', '+100', '-10', '-50'].map(v =>
        item(`${exact.name} ${v}`, v.startsWith('+') ? 'accorder' : 'retirer', `${exact.name} ${v}`),
      );
    return others
      .filter(p => norm(p.name).startsWith(norm(arg)))
      .slice(0, 8)
      .map(p => item(p.name, 'joueur', `${p.name} `));
  },
  read(arg, { members, me }) {
    if (!arg) return { complete: false, outcome: open(null) };
    const others = members.filter(p => p.id !== me),
      c = parseCredit(arg, others);
    if (!c.to)
      return {
        complete: false,
        outcome: say(`Joueur inconnu : « ${c.name} ». Par exemple : /credit-social ${others[0]?.name ?? 'Léa'} +100.`),
      };
    if (c.delta === null || c.delta === 0) return { complete: c.delta !== null, outcome: open(c.to.id) };
    return { complete: true, outcome: send('credit:give', { to: c.to.id, delta: c.delta }) };
  },
};
