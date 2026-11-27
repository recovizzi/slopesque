// Check 9 of check-source.mjs: the layers of the component library (openspec refactor-architecture, decision 18).
// design/ is tokens/ → primitives/ → composites/ → game/: a file imports only its own layer and the layers above it;
// cls.ts, hooks.ts and clock.ts (under all of them) import no layer; index.ts may import every layer (the ?kit page is app/kit/).
// And design/ reads neither the store nor the network: no zustand, no socket.io-client, no app/store or app/net, no
// lib/ module that calls the network, no fetch / WebSocket of its own; from @slopesque/shared, types only.
import fs from 'node:fs';
import path from 'node:path';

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
  const strip = code =>
    code.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
  const networkLib = new Set(
    files.filter(
      f => /^lib\/.*\.tsx?$/.test(f) && NETWORK_CALL.test(strip(fs.readFileSync(path.join(src, f), 'utf8'))),
    ),
  );
  for (const f of files) {
    if (!f.startsWith('design/') || !/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
    const code = strip(fs.readFileSync(path.join(src, f), 'utf8'));
    const at = i => code.slice(0, i).split('\n').length;
    if (rank(f) === null)
      out.push(`${f}: design/${f.split('/')[1]}/ is not a layer (tokens, primitives, composites, game)`);
    const nc = NETWORK_CALL.exec(code);
    if (nc) out.push(`${f}:${at(nc.index)}: « ${nc[0]} » calls the network: design/ gets its values through props`);
    for (const m of code.matchAll(IMPORT)) {
      const spec = m[2] ?? m[3],
        typeOnly = !!m[1],
        where = `${f}:${at(m.index)}`;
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
