// /activity (openspec: chat-activity, Commandes du chat): the window of the activities (alone, or « menu », its first
// suggestion), the window on a kind's formats (`/activity cartes`), the window on a card game's row when it has several
// numbers of players and none is written (`/activity cartes tarot`, `/activity poker`), or a choice written out
// (`/activity cartes tarot 5`, `/activity coinche`, `/activity roulette`). The host's choice applies at once,
// another player's is a vote (none while one runs); the choice that would change nothing is said, not sent
// (update-chat-commands, decisions 9 and 10). The server decides.
import { ACTIVITY_NAMES, cardsChoice, choiceLabel, resolveChoice, sameChoice } from '@slopesque/shared';
import type { ActivityChoice, CardGameKey } from '@slopesque/shared';
import { ACTIVITY_LIST } from '../../../app/activities';
import type { ActivityFormat, ActivityKey, AnyActivity } from '../../../app/activity';
import {
  norm,
  say,
  send,
  type ArgSuggestion,
  type Command,
  type CommandContext,
  type CommandOutcome,
} from './registry';
import { VOTE_BUSY } from './room';

interface Format {
  code: string;
  label: string;
  names: string[];
  choice: ActivityChoice;
  /** A card game's numbers of players (none: a format without one). */
  seats: readonly number[];
  soon: boolean;
}
interface Act {
  /** The activity, and the window's kind when it has formats. */
  activity: ActivityKey;
  code: string;
  label: string;
  names: string[];
  /** Its choice when it has no format. */
  choice: ActivityChoice | null;
  formats: Format[] | null;
  soon: boolean;
}

// The names shown come from the protocol's catalogue; the codes and the aliases typed are each activity's and each
// format's own (its entry in the registry, app/activities.ts), in the protocol's order.
const formatOf = (f: ActivityFormat, soon: boolean): Format => ({
  code: f.code,
  label: f.label,
  names: f.names,
  choice: f.choice,
  seats: f.seats ?? [],
  soon: soon || !!f.soon,
});
/** The formats in the command's order: by rank, else the window's. */
const byRank = (fs: readonly ActivityFormat[]) =>
  fs
    .map((f, i) => ({ f, at: f.rank ?? i }))
    .sort((a, b) => a.at - b.at)
    .map(x => x.f);
/** The activities of `list` (the registry's) as the command reads them. */
export const actsOf = (list: readonly AnyActivity[] = ACTIVITY_LIST): Act[] =>
  (Object.keys(ACTIVITY_NAMES) as ActivityKey[]).flatMap(k => {
    const a = list.find(x => x.key === k);
    if (!a) return [];
    const soon = !!a.soon;
    return [
      {
        activity: k,
        ...a.command,
        label: ACTIVITY_NAMES[k],
        formats: a.formats ? byRank(a.formats).map(f => formatOf(f, soon)) : null,
        choice: a.formats ? null : ({ activity: k } as ActivityChoice), // an activity without a format: its variant alone
        soon,
      },
    ];
  });

/** The first suggestion: the window of the activities (openspec: update-chat-commands). */
const MENU = 'menu';
/** A card game with a choice of players: its numbers follow it. */
const several = (f: Format) => f.seats.length > 1;

const starts = (n: string, name: string) => n === name || n.startsWith(`${name} `);
const rest = (n: string, name: string) => n.slice(name.length).trim();

/** What `/activity …` means: a choice, the window opened on a kind (its format missing) or on a card game (its number
 *  of players missing), an activity or a format announced (« Bientôt »: its name), or nothing understood. */
type Parsed = { choice: ActivityChoice } | { kind: string; game: CardGameKey | null } | { soon: string } | null;

/** `/activity …`: a choice, the window opened on a kind (its format missing) or a card game's row, an announced
 *  activity or format, or not understood. */
export function parseActivity(arg: string, acts = actsOf()): Parsed {
  const n = norm(arg);
  for (const a of acts) {
    const name = a.names.find(x => starts(n, x));
    if (name !== undefined) {
      const r = rest(n, name);
      if (a.soon) return { soon: a.label };
      if (!a.formats) return r ? null : { choice: a.choice! };
      if (!r) return { kind: a.activity, game: null };
      return format(a.formats, r);
    }
    for (const f of a.formats ?? []) if (f.names.some(x => starts(n, x))) return format(a.formats!, n); // « /activity tarot »
  }
  return null;
}
function format(formats: Format[], r: string): Parsed {
  for (const f of formats) {
    const name = f.names.find(x => starts(r, x));
    if (name === undefined) continue;
    if (f.soon) return { soon: f.label };
    const more = rest(r, name);
    // a card game with several numbers of players, none written: its row in the window, to choose one
    if (!more)
      return several(f) && f.choice.activity === 'cards'
        ? { kind: 'cards', game: f.choice.cardGame }
        : { choice: f.choice };
    const seats = several(f) ? f.seats.find(k => String(k) === more) : undefined;
    return seats && f.choice.activity === 'cards' ? { choice: cardsChoice(f.choice.cardGame, seats) } : null;
  }
  return null;
}

const item = (label: string, hint: string, arg: string): ArgSuggestion => ({ label, hint, arg });
const open = (at: string | null, game: CardGameKey | null = null): CommandOutcome => ({
  do: 'open',
  window: { kind: 'activity', at, game },
});

/** The choice changes something (the activity played in the same format is not suggested). */
const fresh = (c: ActivityChoice, ctx: CommandContext) => !sameChoice(ctx.activity, c, ctx.played);

/** « menu » first, then the activities; an activity with formats: its formats (a card game with several numbers of
 *  players: its numbers). What would change nothing is left out. */
function suggest(arg: string, ctx: CommandContext): ArgSuggestion[] {
  const n = norm(arg),
    done = /\s$/.test(arg),
    acts = actsOf();
  const a = acts.find(x => x.names.some(name => starts(n, name) && (n !== name || done)));
  if (a?.formats) {
    const name = a.names.find(x => starts(n, x))!,
      r = rest(n, name);
    const f = a.formats.find(x => several(x) && x.names.some(y => starts(r, y) && (r !== y || done)));
    if (f?.choice.activity === 'cards') {
      const g = f.choice.cardGame;
      return f.seats
        .filter(k => fresh(cardsChoice(g, k), ctx))
        .map(k => item(`${a.code} ${f.code} ${k}`, `${f.label} à ${k}`, `${a.code} ${f.code} ${k}`));
    }
    return a.formats
      .filter(x => (!r || x.names.some(y => y.startsWith(r))) && (several(x) || fresh(x.choice, ctx)))
      .map(x =>
        item(
          `${a.code} ${x.code}`,
          `${a.label} : ${x.label}${x.soon ? ' (bientôt)' : ''}`,
          `${a.code} ${x.code}${several(x) ? ' ' : ''}`,
        ),
      );
  }
  if (a || (starts(n, MENU) && (n !== MENU || done))) return [];
  const menu = MENU.startsWith(n) ? [{ ...item(MENU, 'ouvrir le menu des activités', MENU), run: true }] : [];
  return [
    ...menu,
    ...acts
      .filter(
        x => (!n || x.names.some(y => y.startsWith(n)) || x.code.startsWith(n)) && (!x.choice || fresh(x.choice, ctx)),
      )
      .map(x =>
        item(
          x.code,
          x.soon
            ? `${x.label} (bientôt)`
            : x.formats
              ? `${x.label} : ${x.formats.map(f => f.label).join(', ')}`
              : x.label,
          `${x.code}${x.formats && !x.soon ? ' ' : ''}`,
        ),
      ),
  ];
}

export const activity: Command = {
  id: 'activity',
  code: 'activity',
  names: ['activity', 'activite'],
  hint: "changer d'activité (/activity cartes tarot ; vote si tu n'es pas l'hôte)",
  /** The host always; another player: not while a vote runs (the server's Votes.launch). */
  when: ({ host, voting }) => (host || !voting ? null : VOTE_BUSY),
  suggest,
  read(arg, ctx) {
    if (!arg) return { complete: false, outcome: open(null) };
    if (norm(arg) === MENU) return { complete: true, outcome: open(null) };
    const a = parseActivity(arg);
    if (!a)
      return {
        complete: false,
        outcome: say(
          `Activité inconnue : « ${arg} ». Par exemple : /activity chat, /activity roulette, /activity cartes tarot, ` +
            '/activity demi-disque amphitheatre.',
        ),
      };
    if ('soon' in a) return { complete: true, outcome: say(`${a.soon} arrive bientôt : pas encore jouable.`) };
    // a kind without its format: the window on it (Enter takes a suggestion first); a card game without its number:
    // the window on its row (Enter opens it)
    if ('kind' in a) return { complete: a.game !== null, outcome: open(a.kind, a.game) };
    if (!fresh(a.choice, ctx))
      return { complete: true, outcome: say(`Déjà en cours : ${choiceLabel(resolveChoice(a.choice, ctx.played))}.`) };
    return { complete: true, outcome: send('activity:choose', { choice: a.choice }) };
  },
};
