// @ts-check
// Builds the extension:
//   dist/extension/                    MV3 extension (Chrome, Edge, Brave)
//   dist/extension-firefox/            the same with Firefox's background key (Chromium rejects `background.scripts`)
//   dist/slopesque-extension.zip  the same, zipped (release asset, Chrome "Load unpacked")
// The game itself is the web app (apps/web), built first (`pnpm build` at the root) and copied to app/.
// Two variants (openspec: plan-slopesque-v1 decision 23), installed side by side:
//   SLOPESQUE_RELEASE=1 (the Release workflow): « Slopesque », its key (the fixed Chrome id), its gecko id, its icons;
//   else (`pnpm build`): « Slopesque (dev) », no key (another Chrome id, kept while the folder doesn't move), its own
//   gecko id, the orange « DEV » icons — its own storage, account and server (localhost:23100 by default).
import fs from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { zipSync } from 'fflate';
import { extensionManifest } from './manifest.mjs';

const root = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const web = path.resolve(root, '../web/dist');
if (!fs.existsSync(path.join(web, 'index.html')))
  throw new Error('apps/web/dist is missing: run `pnpm build` at the root');
const underscore = fs.readdirSync(web, { recursive: true }).find(f => path.basename(String(f)).startsWith('_'));
if (underscore) throw new Error(`Chrome refuses files starting with « _ »: ${underscore}`);
const release = process.env.SLOPESQUE_RELEASE === '1';
const name = release ? 'Slopesque' : 'Slopesque (dev)',
  icons = release ? 'icons' : 'icons/dev';
const dist = path.join(root, 'dist');
const ext = path.join(dist, 'extension');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(ext, 'icons'), { recursive: true });

const manifest = extensionManifest({ name, version: pkg.version, description: pkg.description, release });
// Chrome: the public key fixes the extension's id (the same unpacked or from the .crx; see extension-id.txt). The private
// key never enters the repository (CHROME_CRX_KEY secret, slopesque-crx.pem kept locally). Firefox has its gecko id.
const publicKey = fs.readFileSync(path.join(root, 'public-key.txt'), 'utf8').trim();
fs.writeFileSync(
  path.join(ext, 'manifest.json'),
  JSON.stringify(release ? { ...manifest, key: publicKey } : manifest, null, 2),
);
for (const entry of ['background.js', 'panel.js', 'panel-auto.js', 'media-hook.js', 'media-bridge.js'])
  buildSync({
    entryPoints: [path.join(root, 'src', entry)],
    outfile: path.join(ext, entry),
    bundle: true,
    format: 'iife',
    target: ['chrome120', 'firefox128'],
    legalComments: 'inline',
    tsconfigRaw: '{}', // tsconfig.json is for tsc: its `strict` would add a "use strict" to the bundles
    // what only a development build does (the e2e's shorter delay of the panel kept alive, panel-core.js): dropped from
    // the published one (its branch folded away by minifySyntax)
    define: { __SLP_DEV__: String(!release) },
    minifySyntax: true,
  });
fs.cpSync(web, path.join(ext, 'app'), { recursive: true });
// the one WebAssembly the policy lets compile ('wasm-unsafe-eval', manifest.mjs): LAME's .wasm, never without its LGPL
// licence beside it (apps/web/src/features/book/sound/lame/; AMO-REVIEW.md)
const wasm = fs.readdirSync(web, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.wasm'));
const lame = path.join('lame', 'mp3.wasm');
if (wasm.some(f => f !== lame) || (wasm.length && !fs.existsSync(path.join(web, 'lame', 'COPYING.txt'))))
  throw new Error(`the app's one WebAssembly is ${lame}, beside lame/COPYING.txt; found: ${wasm.join(', ')}`);
for (const s of [16, 32, 48, 128])
  fs.copyFileSync(path.join(root, icons, `${s}.png`), path.join(ext, 'icons', `${s}.png`));

const ff = path.join(dist, 'extension-firefox');
fs.cpSync(ext, ff, { recursive: true });
fs.writeFileSync(
  path.join(ff, 'manifest.json'),
  JSON.stringify({ ...manifest, background: { scripts: ['background.js'] } }, null, 2),
);

// zipped in JS: no `zip` binary needed (missing on stock Ubuntu/WSL and Windows)
/** @type {Record<string, Uint8Array>} */
const files = {};
for (const f of fs.readdirSync(ext, { recursive: true, encoding: 'utf8' })) {
  const p = path.join(ext, f);
  if (fs.statSync(p).isFile()) files[f.split(path.sep).join('/')] = fs.readFileSync(p);
}
fs.writeFileSync(path.join(dist, 'slopesque-extension.zip'), zipSync(files, { level: 9 }));
console.log(
  `dist/extension/  ${name} v${manifest.version}${release ? '' : ' (développement : SLOPESQUE_RELEASE=1 pour la version publiée)'}`,
);
console.log('dist/extension-firefox/');
console.log('dist/slopesque-extension.zip');
