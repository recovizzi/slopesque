// The server's layers, checked by the lint (openspec refactor-architecture, decisions 1 and 12): the rooms' core
// (rooms/*.ts) is what every activity may use, so it names no activity, no hub and not the chat; the messages
// (messages/) are below it and name neither the chat, an activity nor the hub; the hub (rooms/hub/) is the way into a
// room and names no activity either; and the Socket.IO server's types (realtime/socket-server.ts, socket-types.ts)
// know nothing of the rooms. What an activity adds, it adds from its own module: nothing here lists one.
// `pnpm --filter @slopesque/server lint` runs it (node scripts/server-layers.mjs).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** A file that really needs an import its layer forbids: its path (relative to src/) and the import's target, with the
 *  reason in one line. Empty: the layers hold without an exception. */
export const EXCEPTIONS = [];

const within = (target, dir) => target === dir || target.startsWith(`${dir}/`);
const isCore = f => /^rooms\/[^/]+\.ts$/.test(f);
const isHub = f => f.startsWith('rooms/hub/');
const SOCKET_TYPES = ['realtime/socket-server.ts', 'realtime/socket-types.ts'];

/** Each layer: which files it holds and what they may not import (a message for each). */
const RULES = [
  {
    holds: isCore,
    layer: 'the rooms’ core (rooms/)',
    forbids: [
      [t => within(t, 'rooms/hub'), 'the hub: the core is below it'],
      [t => within(t, 'activities') || within(t, 'decks'), 'an activity or a deck module: the core names none'],
      [t => within(t, 'chat'), 'the chat: it is above the core (the messages, in messages/, are below it)'],
    ],
  },
  {
    holds: f => within(f, 'messages'),
    layer: 'the messages (messages/)',
    forbids: [
      [
        t => within(t, 'chat') || within(t, 'activities') || within(t, 'decks'),
        'the chat, an activity or a deck module',
      ],
      [t => within(t, 'rooms/hub'), 'the hub'],
    ],
  },
  {
    holds: isHub,
    layer: 'the rooms’ hub (rooms/hub/)',
    forbids: [[t => within(t, 'activities') || within(t, 'decks'), 'an activity or a deck module: the hub names none']],
  },
  {
    holds: f => SOCKET_TYPES.includes(f),
    layer: 'the Socket.IO server’s types (realtime/)',
    forbids: [[t => within(t, 'rooms'), 'rooms/: the server knows nothing of the rooms']],
  },
];

const IMPORT =
  /^\s*(?:import|export)(?:\s+type\b)?(?:[^'";]*?\bfrom)?\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm;
const noComments = text =>
  text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"])\/\/.*$/gm, '$1');

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function serverLayerProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.ts$/.test(f)) continue;
    const rules = RULES.filter(r => r.holds(f));
    if (!rules.length) continue;
    const code = noComments(read(f));
    for (const m of code.matchAll(IMPORT)) {
      const spec = m[1] ?? m[2];
      if (!spec.startsWith('.')) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec)).replace(/\.js$/, '.ts');
      const line = code.slice(0, m.index).split('\n').length + (m[0].startsWith('\n') ? 1 : 0);
      for (const { layer, forbids } of rules)
        for (const [forbidden, why] of forbids) {
          if (forbidden(target) && !EXCEPTIONS.some(e => e.file === f && e.target === target))
            out.push(`${f}:${line}: ${layer} imports ${target}: ${why}`);
        }
    }
  }
  return out;
}

const walk = (dir, base = dir) =>
  readdirSync(dir).flatMap(n => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const problems = serverLayerProblems(walk(src), f => readFileSync(path.join(src, f), 'utf8'));
  if (problems.length) {
    console.error(`Server layers: ${problems.length} problem(s)\n${problems.join('\n')}`);
    process.exit(1);
  }
  console.log('Server layers: the core, the hub and the socket types hold');
}
