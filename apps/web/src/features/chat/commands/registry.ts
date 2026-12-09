// The chat's commands, each declared once (openspec: chat-activity, « Commandes du chat » ; code-architecture,
// « Commandes du chat déclarées une fois »): a Command says its names, its line in the « / » list, what can follow it
// and what its argument means (`read`, the one reading of it). Everything else derives from the list given here: the
// « / » list, the argument's suggestions, whether Enter sends it, the « Commande inconnue » note and what running it
// does (an outcome, run by composer/useSend.ts). A command that doesn't serve here (`when`, the server's rule read in
// the room's state) is neither suggested nor run: its reason is said instead. Pure: no store, no network.
import type {
  ActivityChoice,
  CardGameKey,
  CardsView,
  Intent,
  IntentName,
  IntentResults,
  MemberView,
  PlayedFormats,
} from '@slopesque/shared';
import type { Suggestion } from '../../../lib/emoji';
import { foldAccents } from '../../../lib/text';
import type { AppId } from '../../apps/catalog';

/** Lower case, no accents, spaces for - and _: « Trou-du-Cul » → « trou du cul ». */
export const norm = (s: string) =>
  foldAccents(s.toLowerCase())
    .replace(/[\s_-]+/g, ' ')
    .trim();

/** What a command reads of the room (openspec: update-chat-commands, decisions 10 and 11): the same context for `when`,
 *  `suggest` and `read` — a command that acts otherwise per activity, role or game state reads it in `read`. Built from
 *  the room's state (contextOf), nothing the server hides. */
export interface CommandContext {
  members: MemberView[];
  me: string;
  /** I host the room. */
  host: boolean;
  hostId: string | null;
  /** The activity played, with its format. */
  activity: ActivityChoice;
  /** The server's time (my clock corrected by the measured skew). */
  now: number;
  /** A vote is running in the chat (another one can't start). */
  voting: boolean;
  /** The card table: a round played, the late player. */
  cards: Pick<CardsView, 'playing' | 'late'>;
  /** What the room plays beyond its activity: each card game's seats, the Demi-disque's mode. */
  played: PlayedFormats;
}

/** A window a command opens: /activity's (on a kind's formats, or every kind; `game`: on a card game's row, its
 *  number of players to choose), /credit-social's (on a player, or the list). A new window: its variant here, and its
 *  component in ChatModals. */
export type CommandWindow =
  { kind: 'activity'; at: string | null; game: CardGameKey | null } | { kind: 'credit'; to: string | null };

/** An intent a command sends (its body typed by the protocol), and what its answer says to me (without: nothing; a
 *  refusal is always said). */
export type Sending<N extends IntentName> = { intent: N; body: Intent<N>; said?(value: IntentResults[N]): string };
type AnySending = { [N in IntentName]: Sending<N> }[IntentName];

/** What running a command does: a note to me only, a window, an intent sent, or the screamer's picture (local: the
 *  picture waiting above the field), or the apps mode (`apps`: an app shown, null: the launcher). A new kind: its variant here, and its case in useSend's `command`. */
export type CommandOutcome =
  | { do: 'note'; text: string }
  | { do: 'open'; window: CommandWindow }
  | { do: 'apps'; app: AppId | null }
  | ({ do: 'send' } & AnySending)
  | { do: 'scream'; emoji: string | null };

/** What a command's argument means: complete (Enter sends it, even with a suggestion shown), and what it does. */
export interface Reading {
  complete: boolean;
  outcome: CommandOutcome;
}

/** What can follow a command: the argument written when it is taken (after `/<word> `), its label and hint; `run`:
 *  taken, it runs at once (« menu »). */
export interface ArgSuggestion {
  label: string;
  hint: string;
  arg: string;
  run?: boolean;
}

export interface Command {
  /** Its stable name, in the code. */
  id: string;
  /** Its name, shown and written (« credit-social »). */
  code: string;
  /** Every name that can be typed, as `norm` reads them (« credit social », « credit »…): its code among them. */
  names: readonly string[];
  /** Its line in the « / » list (French). */
  hint: string;
  /** Why it can't be used here (said at once, to me only), or null; then it is neither suggested nor run. The rule
   *  the server applies, read in the room's state: the server decides anyway. */
  when?(ctx: CommandContext): string | null;
  /** What can follow the argument typed so far (raw, its last space kept); null: nothing to suggest. */
  suggest?(arg: string, ctx: CommandContext): ArgSuggestion[] | null;
  /** Its argument (spaces collapsed, '' without one): the one reading of it. */
  read(arg: string, ctx: CommandContext): Reading;
}

/** A note said to me only. */
export const say = (text: string): CommandOutcome => ({ do: 'note', text });
/** An intent sent (its body checked against the protocol), and what its answer says. */
export const send = <N extends IntentName>(
  intent: N,
  body: Intent<N>,
  said?: (value: IntentResults[N]) => string,
): CommandOutcome => ({ do: 'send', intent, body, said }) as CommandOutcome;

/** The command typed as `word` (any of its names, accents, case, - and _ left out), or null. */
export function findCommand(list: readonly Command[], word: string) {
  const n = norm(word);
  return list.find(c => c.names.includes(n)) ?? null;
}

/** `/word the rest`: the word as typed, and the rest with its spaces collapsed. */
export function splitCommand(text: string) {
  const [word = '', ...rest] = text.slice(1).trim().split(/\s+/);
  return { word, arg: rest.join(' ') };
}

/** The commands that serve here. */
export const usable = (list: readonly Command[], ctx: CommandContext) => list.filter(c => !c.when?.(ctx));

/** The « / » list while the command's name is typed (`/act`): each command serving here whose code starts with it;
 *  else null. */
export function commandSuggestions(list: readonly Command[], draft: string, ctx: CommandContext): Suggestion[] | null {
  const m = draft.match(/^\/([a-z-]*)$/i);
  if (!m) return null;
  const typed = m[1]!.toLowerCase();
  return usable(list, ctx)
    .filter(c => c.code.startsWith(typed))
    .map(c => ({ code: c.code, cmd: c.hint }));
}

/** What can follow the command being typed, or null when it isn't one with suggestions (the word kept as typed);
 *  nothing for a command that doesn't serve here. */
export function argSuggestions(list: readonly Command[], draft: string, ctx: CommandContext): Suggestion[] | null {
  const m = draft.match(/^\/(\S+)\s(.*)$/s);
  if (!m) return null;
  const c = findCommand(list, m[1]!);
  if (!c?.suggest) return null;
  if (c.when?.(ctx)) return [];
  return (c.suggest(m[2]!, ctx) ?? []).map(s => ({
    code: s.label,
    cmd: s.hint,
    fill: `/${m[1]} ${s.arg}`,
    arg: true,
    ...(s.run ? { run: true } : {}),
  }));
}

/** A command with suggestions, written out with its argument: Enter sends it rather than taking a suggestion. */
export function isComplete(list: readonly Command[], draft: string, ctx: CommandContext) {
  const m = draft.match(/^\/(\S+)\s+(.+)$/s);
  const c = m ? findCommand(list, m[1]!) : null;
  return !!c?.suggest && c.read(splitCommand(draft).arg, ctx).complete;
}

/** What running `text` does: its command's outcome, why it can't run here (nothing sent), or the commands serving here
 *  when it is unknown. */
export function runCommand(list: readonly Command[], text: string, ctx: CommandContext): CommandOutcome {
  const { word, arg } = splitCommand(text),
    c = findCommand(list, word);
  if (!c)
    return say(
      `Commande inconnue : /${word}. Commandes : ${usable(list, ctx)
        .map(x => `/${x.code}`)
        .join(', ')}.`,
    );
  const why = c.when?.(ctx);
  return why ? say(why) : c.read(arg, ctx).outcome;
}
