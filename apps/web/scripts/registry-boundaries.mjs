// Check 16 of check-source.mjs: the activities' and the card games' registries (openspec refactor-web-registries). The
// shell (app/, but its ?kit page, its lists of stylesheets, the activities' registry, app/activities.ts, and the
// contract, app/activity.ts, which declares the room's fields an entry reads) and the Salon bubble's reading of the
// room (features/apps/room-info.ts) name no activity but the chat, the room's default, and no card game: it imports no
// activity's folder, and writes no key of one in a string, as a property or as an object's key — it reads the registry. The common card table
// (features/cards/, but each game's folder and the games' registry, games.ts) names no card game the same way. The
// keys are the protocol's (packages/shared: ACTIVITY_NAMES, each game's entry of CARD_GAMES), read from its sources:
// a new activity or game is guarded without a line here. Tests are left out (they build a game's states).
import fs from 'node:fs';
import path from 'node:path';
import { importsOf } from './draw-boundaries.mjs';
import { lineOf, stripTs } from './source-scan.mjs';

/** The room's default activity: the shell shows its chat itself (the page, the left drawer). */
const DEFAULT_ACTIVITY = 'chat';
const isTest = f => /\.test\.tsx?$/.test(f);
const SHELL_LISTS = ['app/styles.ts', 'app/dev-styles.ts', 'app/activities.ts', 'app/activity.ts'];
const ROOM_INFO = 'features/apps/room-info.ts';

/** The zones and what each may not name. */
function zones({ activities, games }) {
  const named = activities.filter(a => a !== DEFAULT_ACTIVITY);
  const gameFolder = f => games.some(g => f.startsWith(`features/cards/${g}/`));
  return [
    {
      zone: 'the shell (app/)',
      holds: f => f.startsWith('app/') && !f.startsWith('app/kit/') && !SHELL_LISTS.includes(f),
      keys: [...named, ...games],
      folders: named.map(a => `features/${a}`),
      why: 'it reads the activities’ registry (app/activities.ts)',
    },
    {
      zone: 'the Salon bubble (features/apps/room-info.ts)',
      holds: f => f === ROOM_INFO,
      keys: [...named, ...games],
      folders: named.map(a => `features/${a}`),
      why: 'it reads the activities’ registry (label, myTurn)',
    },
    {
      zone: 'the card table (features/cards/)',
      holds: f => f.startsWith('features/cards/') && !gameFolder(f) && f !== 'features/cards/games.ts',
      keys: games,
      folders: games.map(g => `features/cards/${g}`),
      why: 'it reads the games’ registry (features/cards/games.ts)',
    },
  ];
}

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text, `keys` the protocol's
 *  activities and card games. */
export function registryProblems(files, read, keys) {
  const out = [];
  for (const { zone, holds, keys: names, folders, why } of zones(keys)) {
    if (!names.length) continue;
    const word = `(?:${names.join('|')})`;
    // a key in a string ('disk', "tarot", `cards`), as a property (room.disk) or as an object's key ({ tarot: … })
    const NAME = new RegExp(`(['"\`])(${word})\\1|\\.(${word})\\b|[{,]\\s*(${word})\\s*:`, 'g');
    for (const f of files) {
      if (!/\.tsx?$/.test(f) || isTest(f) || !holds(f)) continue;
      const text = read(f);
      for (const { line, target } of importsOf(f, text)) {
        const folder = target && folders.find(d => target === d || target.startsWith(`${d}/`));
        if (folder) out.push(`${f}:${line}: ${zone} imports ${target}: ${why}`);
      }
      const code = stripTs(text);
      for (const m of code.matchAll(NAME))
        out.push(`${f}:${lineOf(code, m.index)}: ${zone} names « ${m[2] ?? m[3] ?? m[4]} »: ${why}`);
    }
  }
  return out;
}

/** The protocol's activities (ACTIVITY_NAMES, in packages/shared) and card games (each `<JEU>_GAME`'s key). */
export function protocolKeys(shared) {
  const room = fs.readFileSync(path.join(shared, 'room.ts'), 'utf8');
  const block = /export const ACTIVITY_NAMES = \{([^}]*)\}/.exec(room)?.[1] ?? '';
  const activities = [...block.matchAll(/^\s*(\w+):/gm)].map(m => m[1]);
  const cards = path.join(shared, 'cards');
  const games = fs
    .readdirSync(cards)
    .filter(n => n.endsWith('.ts') && !n.endsWith('.test.ts'))
    .flatMap(n => {
      const m = /export const \w+_GAME = \{[^}]*?\bkey: '(\w+)'/.exec(fs.readFileSync(path.join(cards, n), 'utf8'));
      return m ? [m[1]] : [];
    });
  if (!activities.length || !games.length) throw new Error('registry-boundaries: the protocol’s keys were not found');
  return { activities, games };
}
