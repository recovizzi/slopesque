// Check 9 of check-source.mjs: the layers of the component library (openspec refactor-architecture, decision 18).
// design/ is tokens/ → primitives/ → composites/ → game/: a file imports only its own layer and the layers above it;
// cls.ts, hooks.ts and clock.ts (under all of them) import no layer; index.ts may import every layer (the ?kit page is app/kit/).
// And design/ reads neither the store nor the network: no zustand, no socket.io-client, no app/store or app/net, no
// lib/ module that calls the network, no fetch / WebSocket of its own; from @slopesque/shared, types only.
import fs from 'node:fs';
import path from 'node:path';
import { lineOf, stripTs } from './source-scan.mjs';

const RANK = { tokens: 0, primitives: 1, composites: 2, game: 3 };
const ROOT_RANK = { 'cls.ts': 0, 'hooks.ts': 0, 'clock.ts': 0, 'index.ts': 4 };
/** The rank of a file of design/ in its layers (undefined: not in design/, null: in a folder that is no layer). */
function rank(f) {
  const parts = f.split('/');
  if (parts[0] !== 'design') return undefined;
  return parts.length === 2 ? (ROOT_RANK[parts[1]] ?? 0) : (RANK[parts[1]] ?? null);
}
const layer = f => f.split('/')[1].replace(/\.tsx?$/, ''); // its folder, or its name at the root

const IMPORT =
  /^\s*(?:import|export)(\s+type\b)?(?:[^'";]*?\bfrom)?\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm;
const NETWORK_CALL = /\bfetch\(|\bnew\s+(?:WebSocket|EventSource|XMLHttpRequest)\b/;
const NETWORK_PACKAGES = new Set(['zustand', 'socket.io-client']);
const STORE_OR_NET = new Set(['app/store.ts', 'app/net.ts']);

/** The source file a relative import of `from` names, relative to src/ (or null: a package, or not found). */
function resolve(src, from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`])
    if (fs.existsSync(path.join(src, c)) && fs.statSync(path.join(src, c)).isFile()) return c;
  return null;
}

/** The problems of design/'s files among `files` (paths relative to `src`, comments already left in). */
export function designLayerProblems(src, files) {
  const out = [];
  const networkLib = new Set(
    files.filter(
      f => /^lib\/.*\.tsx?$/.test(f) && NETWORK_CALL.test(stripTs(fs.readFileSync(path.join(src, f), 'utf8'))),
    ),
  );
  for (const f of files) {
    if (!f.startsWith('design/') || !/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
    const code = stripTs(fs.readFileSync(path.join(src, f), 'utf8'));
    if (rank(f) === null)
      out.push(`${f}: design/${f.split('/')[1]}/ is not a layer (tokens, primitives, composites, game)`);
    const nc = NETWORK_CALL.exec(code);
    if (nc)
      out.push(`${f}:${lineOf(code, nc.index)}: « ${nc[0]} » calls the network: design/ gets its values through props`);
    for (const m of code.matchAll(IMPORT)) {
      const spec = m[2] ?? m[3],
        typeOnly = !!m[1],
        where = `${f}:${lineOf(code, m.index)}`;
      if (NETWORK_PACKAGES.has(spec))
        out.push(
          `${where}: imports ${spec} (the store or the network): give the value through a prop, from a hook of app/`,
        );
      if (spec.startsWith('@slopesque/shared') && !typeOnly)
        out.push(`${where}: imports values of ${spec}: design/ may import its types only (import type)`);
      const target = resolve(src, f, spec);
      if (!target) continue;
      if (STORE_OR_NET.has(target) || networkLib.has(target))
        out.push(
          `${where}: imports ${target} (the store or the network): give the value through a prop, from a hook of app/`,
        );
      const [from, to] = [rank(f), rank(target)];
      if (to !== undefined && from !== null && (to === null || to > from))
        out.push(
          `${where}: ${layer(f)} imports ${target} (${layer(target)}): a layer of design/ imports only the layers above it (tokens → primitives → composites → game)`,
        );
    }
  }
  return out;
}

const BARREL = /export\s*(?:type\s*)?\{[^}]*\}\s*from\s*'([^']+)';/g;
const barrelRank = spec => ({ primitives: 1, composites: 2, game: 3 })[spec.split('/')[1]] ?? 0;

/** The problems of design/index.ts's order: its exports go by layer (cls.ts, hooks.ts… first, then primitives/,
 *  composites/, game/), each layer by path. `read(file)` gives a file's text. */
export function barrelOrderProblems(files, read) {
  if (!files.includes('design/index.ts')) return [];
  const specs = [...stripTs(read('design/index.ts')).matchAll(BARREL)].map(m => m[1]);
  const key = spec => `${barrelRank(spec)}${spec}`;
  const out = [];
  for (let i = 1; i < specs.length; i++)
    if (key(specs[i]) < key(specs[i - 1]))
      out.push(
        `design/index.ts: ${specs[i]} is exported after ${specs[i - 1]}: keep the exports in the order of the layers, then of their path`,
      );
  return out;
}
