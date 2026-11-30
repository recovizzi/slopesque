// /activity (openspec: chat-activity, Commandes du chat): the window of the activities (alone, or « menu », its first
// suggestion), the window on a kind's formats (`/activity cartes`), or a choice written out (`/activity cartes tarot
// 5`, `/activity poker`). The host's choice applies at once, another player's is a vote: the server decides.
import {
  ACTIVITY_NAMES as ACT,
  CARD_GAME_NAMES as GAME,
  CARD_PLAYERS,
  DISK_MODE_NAMES as MODE,
  cardsChoice,
} from '@slopesque/shared';
import type { ActivityChoice, CardGameKey, DiskMode } from '@slopesque/shared';
import { norm, say, send, type ArgSuggestion, type Command, type CommandOutcome } from './registry';

type Activity = ActivityChoice['activity'];
interface Format {
  code: string;
  label: string;
  names: string[];
  choice: ActivityChoice;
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
  })),
  cards: (Object.keys(GAMES) as CardGameKey[]).map(g => ({ ...GAMES[g], label: GAME[g], choice: cardsChoice(g) })),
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
const TAROT = 'tarot';

const starts = (n: string, name: string) => n === name || n.startsWith(`${name} `);
const rest = (n: string, name: string) => n.slice(name.length).trim();

/** `/activity …`: a choice, the window opened on a kind (its format missing), or not understood. */
export function parseActivity(arg: string): { choice: ActivityChoice } | { kind: string } | null {
  const n = norm(arg);
  for (const a of ACTS) {
    const name = a.names.find(x => starts(n, x));
    if (name !== undefined) {
      const r = rest(n, name);
      if (!a.formats) return r ? null : { choice: a.choice! };
      if (!r) return { kind: a.activity };
      return format(a.formats, r);
    }
    for (const f of a.formats ?? []) if (f.names.some(x => starts(n, x))) return format(a.formats!, n); // « /activity tarot »
  }
  return null;
}
function format(formats: Format[], r: string): { choice: ActivityChoice } | null {
  for (const f of formats) {
    const name = f.names.find(x => starts(r, x));
    if (name === undefined) continue;
    const more = rest(r, name);
    if (!more) return { choice: f.choice };
    const seats = f.code === TAROT ? CARD_PLAYERS.tarot.find(k => String(k) === more) : undefined;
    return seats ? { choice: { activity: 'cards', cardGame: 'tarot', tarotPlayers: seats } } : null;
  }
  return null;
}

const item = (label: string, hint: string, arg: string): ArgSuggestion => ({ label, hint, arg });
const open = (at: string | null): CommandOutcome => ({ do: 'open', window: { kind: 'activity', at } });

/** « menu » first, then the activities; an activity with formats: its formats (the Tarot: its seats). */
function suggest(arg: string): ArgSuggestion[] {
  const n = norm(arg),
    done = /\s$/.test(arg);
  const a = ACTS.find(x => x.names.some(name => starts(n, name) && (n !== name || done)));
  if (a?.formats) {
    const name = a.names.find(x => starts(n, x))!,
      r = rest(n, name);
    const f = a.formats.find(x => x.code === TAROT && x.names.some(y => starts(r, y) && (r !== y || done)));
    if (f)
      return CARD_PLAYERS.tarot.map(k => item(`${a.code} tarot ${k}`, `${GAME.tarot} à ${k}`, `${a.code} tarot ${k}`));
    return a.formats
      .filter(x => !r || x.names.some(y => y.startsWith(r)))
      .map(x =>
        item(`${a.code} ${x.code}`, `${a.label} : ${x.label}`, `${a.code} ${x.code}${x.code === TAROT ? ' ' : ''}`),
      );
  }
  if (a || (starts(n, MENU) && (n !== MENU || done))) return [];
  const menu = MENU.startsWith(n) ? [{ ...item(MENU, 'ouvrir le menu des activités', MENU), run: true }] : [];
  return [
    ...menu,
    ...ACTS.filter(x => !n || x.names.some(y => y.startsWith(n)) || x.code.startsWith(n)).map(x =>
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
  suggest,
  read(arg) {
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
    if ('kind' in a) return { complete: false, outcome: open(a.kind) };
    return { complete: true, outcome: send('activity:choose', { choice: a.choice }) };
  },
};
