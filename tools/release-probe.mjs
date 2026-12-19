// @ts-check
// `node tools/release-probe.mjs <dir>...`: the probe of the extension's RELEASE build. Each folder is a built extension
// (`apps/extension/dist/extension`, `apps/extension/dist/extension-firefox`): no script under its `app/assets/` may carry
// what only a development build keeps (the book's test switch, the sample book, the labs). Exits 1 on a leak.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** What must never ship in a release, with what it is. */
export const RELEASE_MARKERS = [
  { marker: 'slp-book-test', what: "l'interrupteur du mode test du livre (localStorage)" },
  { marker: 'Pipo le petit nuage', what: "le livre d'exemple (jeux d'essai)" },
  { marker: 'book-lab', what: 'le labo du livre' },
  // minified, Tweakpane never writes its name: the class of its root view, in the stylesheet it injects, says it
  { marker: 'tp-rotv', what: 'le panneau de réglages de développement (Tweakpane)' },
  // the ambient occlusion of the lab's passes (@slopesque/book-reader/lab), the name of its three.js shader
  { marker: 'GTAOShader', what: 'les outils de mesure du labo du livre (@slopesque/book-reader/lab)' },
];

/**
 * The markers found in the scripts of a built extension folder.
 * @param {string} dir the built extension
 * @returns {{ file: string, marker: string }[]}
 */
export function releaseLeaks(dir) {
  const assets = join(dir, 'app', 'assets');
  if (!existsSync(assets)) throw new Error(`${assets} n'existe pas : le dossier n'est pas une extension construite`);
  const leaks = [];
  for (const name of readdirSync(assets).sort()) {
    if (!name.endsWith('.js')) continue;
    const text = readFileSync(join(assets, name), 'utf8');
    for (const { marker } of RELEASE_MARKERS)
      if (text.includes(marker)) leaks.push({ file: join(assets, name), marker });
  }
  return leaks;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dirs = process.argv.slice(2);
  if (!dirs.length) {
    console.error('Usage : node tools/release-probe.mjs <dossier de l’extension construite>...');
    process.exit(1);
  }
  let bad = 0;
  for (const dir of dirs) {
    try {
      for (const { file, marker } of releaseLeaks(dir)) {
        const what = RELEASE_MARKERS.find(m => m.marker === marker)?.what;
        console.error(`✖ ${file} : « ${marker} » (${what}) ne doit pas être dans une version publiée`);
        bad++;
      }
    } catch (e) {
      console.error(`✖ ${/** @type {Error} */ (e).message}`);
      bad++;
    }
  }
  if (bad) process.exit(1);
  console.log(`✓ aucune trace du développement dans ${dirs.join(', ')}`);
}
