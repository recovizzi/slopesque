// SPIKE (real network, in no suite): the Navigateur as built, on real sites — the frame bypass, its card, the http
// addresses opened in https first, the Google search. Each address typed in the address field, its result (the card,
// or the site read from inside) printed and captured, with and without the access to every site:
//   SPIKE_OUT=<dir> SPIKE_ALLSITES=0|1 node tests/e2e/spike/frame-cases.mjs   (needs `pnpm build`, the dev services)
// The tracking is given (webNavigation): the failures are seen.
import path from 'node:path';
import { stopServer } from '../lib.mjs';
import { navigator } from './navigator.mjs';

const all = process.env.SPIKE_ALLSITES !== '0';
const out = process.env.SPIKE_OUT ?? path.join(import.meta.dirname, 'captures');
const tag = all ? 'allsites' : 'nosites';
const { A, pane, visit } = await navigator({ allSites: all, out });
const sitesCard = pane.getByRole('group', { name: 'Sites qui refusent l’affichage' });

const CASES = [
  ['https://www.humanite.fr/', 'humanite'],
  ['humanite', 'search-humanite'], // not an address: Google's search
  ['http://www.humanite.fr/', 'http-humanite'], // an https version: shown in https
  ['http://neverssl.com/', 'http-neverssl'], // http only: the blocked card
  ['https://docs.hatchet.run/v1/workers', 'hatchet'],
];
for (const [text, name] of CASES) {
  const r = await visit(text, `${tag}-${name}`, 6000);
  console.log('  sites card:', await sitesCard.count(), '| card text:', r.failure ? await cardText() : '-');
}
async function cardText() {
  return (await pane.locator('.browser-failure-card').textContent()).replace(/\s+/g, ' ').slice(0, 220);
}
await A.close();
await stopServer();
process.exit(0);
