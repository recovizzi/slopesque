// /activity (openspec: chat-activity, Commandes du chat): the window of the activities (alone, or « menu », its first
// suggestion), the window on a kind's formats (`/activity cartes`), the window on a card game's row when it has several
// numbers of players and none is written (`/activity cartes tarot`, `/activity poker`), or a choice written out
// (`/activity cartes tarot 5`, `/activity coinche`, `/activity sondage`). The host's choice applies at once,
// another player's is a vote (none while one runs); the choice that would change nothing is said, not sent
// (update-chat-commands, decisions 9 and 10). The server decides.
import {
  ACTIVITY_NAMES as ACT,
  CARD_GAME_NAMES as GAME,
  CARD_PLAYERS,
  DISK_MODE_NAMES as MODE,
  cardsChoice,
  choiceLabel,
  resolveChoice,
  sameChoice,
} from '@slopesque/shared';
import type { ActivityChoice, CardGameKey, DiskMode } from '@slopesque/shared';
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

type Activity = ActivityChoice['activity'];
interface Format {
  code: string;
  label: string;
  names: string[];
  choice: ActivityChoice;
  /** A card game's numbers of players (none: a format without one). */
  seats: readonly number[];
}
interface Act {
  /** The activity, and the window's kind when it has formats. */
  activity: Activity;
  code: string;
  label: string;
  names: string[];
  /** Its choice when it has no format. */
  choice: ActivityChoice | null;
  formats: Format[] | null;
}

// The names shown come from the protocol's catalogue; the codes and the aliases typed are the command's own, one entry
// per mode, game and activity of the catalogue (a new one without its names doesn't compile), in the order suggested.
const MODES: Record<DiskMode, { code: string; names: string[] }> = {
  ray: { code: 'rayon-libre', names: ['rayon libre', 'rayon', 'libre'] },
  amphi: { code: 'amphitheatre', names: ['amphitheatre', 'amphi'] },
};
const GAMES: Record<CardGameKey, { code: string; names: string[] }> = {
  tdc: { code: 'trou-du-cul', names: ['trou du cul', 'tdc', 'president'] },
  tarot: { code: 'tarot', names: ['tarot'] },
  coinche: { code: 'coinche', names: ['coinche', 'belote coinchee', 'belote', 'contree', 'couinche'] },
  holdem: {
    code: 'holdem',
    names: ['texas holdem', 'texasholdem', "texas hold'em", 'texas hold em', "hold'em", 'holdem', 'texas', 'poker'],
  },
};
const NAMES: Record<Activity, { code: string; names: string[] }> = {
  chat: { code: 'chat', names: ['chat'] },
  disk: { code: 'demi-disque', names: ['demi disque', 'disque', 'disk'] },
  poll: { code: 'sondage', names: ['sondage', 'poll'] },
  wheel: { code: 'roulette', names: ['roulette', 'roue', 'wheel'] },
  cards: { code: 'cartes', names: ['cartes', 'carte', 'cards'] },
  lowtide: { code: 'low-tide', names: ['low tide', 'lowtide', 'jeux web', 'web'] },
};
const FORMATS: Partial<Record<Activity, Format[]>> = {
  disk: (Object.keys(MODES) as DiskMode[]).map(m => ({
    ...MODES[m],
    label: MODE[m],
    choice: { activity: 'disk', mode: m },
    seats: [],
  })),
  cards: (Object.keys(GAMES) as CardGameKey[]).map(g => ({
    ...GAMES[g],
    label: GAME[g],
    choice: cardsChoice(g),
    seats: CARD_PLAYERS[g],
  })),
};
const ACTS: Act[] = (Object.keys(NAMES) as Activity[]).map(a => ({
  activity: a,
  ...NAMES[a],
  label: ACT[a],
  formats: FORMATS[a] ?? null,
  choice: FORMATS[a] ? null : ({ activity: a } as ActivityChoice), // an activity without a format: its variant alone
}));

/** The first suggestion: the window of the activities (openspec: update-chat-commands). */
const MENU = 'menu';
/** A card game with a choice of players: its numbers follow it. */
const several = (f: Format) => f.seats.length > 1;

const starts = (n: string, name: string) => n === name || n.startsWith(`${name} `);
const rest = (n: string, name: string) => n.slice(name.length).trim();

/** What `/activity …` means: a choice, the window opened on a kind (its format missing) or on a card game (its number
 *  of players missing), or nothing understood. */
type Parsed = { choice: ActivityChoice } | { kind: string; game: CardGameKey | null } | null;

/** `/activity …`: a choice, the window opened on a kind (its format missing) or a card game's row, or not understood. */
export function parseActivity(arg: string): Parsed {
  const n = norm(arg);
  for (const a of ACTS) {
    const name = a.names.find(x => starts(n, x));
    if (name !== undefined) {
      const r = rest(n, name);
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
    done = /\s$/.test(arg);
  const a = ACTS.find(x => x.names.some(name => starts(n, name) && (n !== name || done)));
  if (a?.formats) {
    const name = a.names.find(x => starts(n, x))!,
      r = rest(n, name);
    const f = a.formats.find(x => several(x) && x.names.some(y => starts(r, y) && (r !== y || done)));
    if (f?.choice.activity === 'cards') {
      const g = f.choice.cardGame;
      return f.seats
        .filter(k => fresh(cardsChoice(g, k), ctx))
        .map(k => item(`${a.code} ${f.code} ${k}`, `${GAME[g]} à ${k}`, `${a.code} ${f.code} ${k}`));
    }
    return a.formats
      .filter(x => (!r || x.names.some(y => y.startsWith(r))) && (several(x) || fresh(x.choice, ctx)))
      .map(x => item(`${a.code} ${x.code}`, `${a.label} : ${x.label}`, `${a.code} ${x.code}${several(x) ? ' ' : ''}`));
  }
  if (a || (starts(n, MENU) && (n !== MENU || done))) return [];
  const menu = MENU.startsWith(n) ? [{ ...item(MENU, 'ouvrir le menu des activités', MENU), run: true }] : [];
  return [
    ...menu,
    ...ACTS.filter(
      x => (!n || x.names.some(y => y.startsWith(n)) || x.code.startsWith(n)) && (!x.choice || fresh(x.choice, ctx)),
    ).map(x =>
      item(
        x.code,
        x.formats ? `${x.label} : ${x.formats.map(f => f.label).join(', ')}` : x.label,
        `${x.code}${x.formats ? ' ' : ''}`,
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
          `Activité inconnue : « ${arg} ». Par exemple : /activity chat, /activity sondage, /activity cartes tarot, ` +
            '/activity demi-disque amphitheatre.',
        ),
      };
    // a kind without its format: the window on it (Enter takes a suggestion first); a card game without its number:
    // the window on its row (Enter opens it)
    if ('kind' in a) return { complete: a.game !== null, outcome: open(a.kind, a.game) };
    if (!fresh(a.choice, ctx))
      return { complete: true, outcome: say(`Déjà en cours : ${choiceLabel(resolveChoice(a.choice, ctx.played))}.`) };
    return { complete: true, outcome: send('activity:choose', { choice: a.choice }) };
  },
};
