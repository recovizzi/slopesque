// The mentions (openspec: add-mentions), without React or DOM (mentions.test.ts): as shown in a text (the member's
// current name and hue), as suggested after « @ », and taken from the suggestions into the field.
import {
  mentionTargets,
  mentionsOf,
  participantsOf,
  type MemberView,
  type Mention,
  type MessageView,
  type Quote,
  type RoomState,
} from '@slopesque/shared';
import type { Suggestion } from './emoji';
import type { MentionMark } from './rich-text';
import { foldAccents } from './text';

/** Mentions as shown: the member's current name and hue (he renamed: his new name), or the name written when he is
 *  no longer in the room (his account deleted), with no hue; « @everyone » / « @activity » as written, marked mine
 *  when they include me in someone else's message (`mine`: the message is mine; `participants`: frozen for
 *  « @activity »). `text` holds them (a message's, or a quote's). */
function marks(
  text: string,
  list: Mention[],
  members: ReadonlyMap<string, MemberView>,
  me: string,
  mine: boolean,
  participants: readonly string[],
): MentionMark[] {
  return list.map(x => {
    if ('special' in x)
      return {
        at: x.at,
        len: x.len,
        name: x.special,
        hue: null,
        special: true,
        me: !mine && mentionTargets(x, me, participants),
      };
    const who = members.get(x.id);
    return {
      at: x.at,
      len: x.len,
      name: who?.name || text.slice(x.at + 1, x.at + x.len),
      hue: who ? who.hue : null,
      me: x.id === me,
    };
  });
}
/** A message's mentions as shown (its list, the reply bar, the bubble over a quote when it is loaded). */
export const mentionMarks = (m: MessageView, members: ReadonlyMap<string, MemberView>, me: string) =>
  marks(m.text, mentionsOf(m.data), members, me, m.from === me, participantsOf(m.data));
/** A quote's mentions as shown, the same way: those the server kept within its text (Quote.mentions; the device's
 *  cache holds this protocol's quotes only: lib/chat-cache.ts); a mention past the text stays text (parseRich). */
export const quoteMarks = (q: Quote, members: ReadonlyMap<string, MemberView>, me: string) =>
  marks(q.text, q.mentions, members, me, q.from === me, []);

/** What is typed after an « @ » right before the caret (at the start, or after a space or a sign), or null. */
export function mentionQuery(before: string) {
  const q = before.match(/(?:^|[^\p{L}\p{N}_])@([^@\n]{0,20})$/u);
  return q ? q[1]! : null;
}
const fold = (s: string) => foldAccents(s).toLowerCase();
/** The members to mention for what is typed after « @ » (accents and case aside): those whose name starts with it,
 *  then those whose name holds it; me and nameless members left out. */
export function mentionSuggestions(q: string, members: readonly MemberView[], me: string, limit = 6): Suggestion[] {
  const f = fold(q),
    named = members.filter(m => m.id !== me && m.name);
  const starts = named.filter(m => fold(m.name).startsWith(f)),
    holds = named.filter(m => !starts.includes(m) && fold(m.name).includes(f));
  return [...starts, ...holds]
    .slice(0, limit)
    .map(m => ({ code: m.name, who: { id: m.id, hue: m.hue, photo: m.photo } }));
}
/** What « @activity » would target now, as the server freezes it (openspec: add-mentions, decision 7): the players
 *  seated at the card table, else the members present; me left out. Its hint in the suggestions, or null when there
 *  is no one (it is not offered). */
export function activityHint(room: Pick<RoomState, 'activity' | 'members' | 'cards'>, me: string) {
  if (room.activity.activity === 'cards')
    return room.cards.seats.some(s => s.player && s.player !== me) ? 'les joueurs à la table' : null;
  return room.members.some(m => m.id !== me && m.presence === 'here') ? 'les membres présents' : null;
}
/** « @everyone » (« tout le salon ») then « @activity » (its hint, when offered) for what is typed after « @ »: first
 *  in the suggestions, before the members. */
export function specialSuggestions(q: string, activity: string | null): Suggestion[] {
  const f = fold(q);
  const all = [
    { code: 'everyone', special: 'tout le salon' },
    ...(activity ? [{ code: 'activity', special: activity }] : []),
  ];
  return all.filter(s => s.code.includes(f));
}
/** The text before the caret with its trailing « @…» replaced by the member's « @name » and a space. */
export const applyMention = (before: string, name: string) => before.replace(/@[^@\n]*$/u, `@${name} `);
