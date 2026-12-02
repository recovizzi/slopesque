// SPIKE (real network, in no suite): Google in the Navigateur's frame. Google refuses frames (X-Frame-Options), except
// with `igu=1` (the parameter of embedded browsers): measured with and without the frame bypass (SPIKE_ALLSITES=0:
// without the host permission to every site, so no rule acts), a search typed in the address field and one typed in
// Google's own box; the EU consent wall captured if it shows.
//   SPIKE_OUT=<dir> SPIKE_ALLSITES=0|1 node tests/e2e/spike/frame-search.mjs   (needs `pnpm build`, the dev services)
import path from 'node:path';
import { stopServer } from '../lib.mjs';
import { navigator } from './navigator.mjs';

const all = process.env.SPIKE_ALLSITES !== '0';
const out = process.env.SPIKE_OUT ?? path.join(import.meta.dirname, 'captures');
const tag = all ? 'allsites' : 'nobypass';
const { A, page, f, visit } = await navigator({ allSites: all, out });

await visit('https://www.google.com/search?q=humanite', `${tag}-google-search-plain`);
await visit('https://www.google.com/search?q=humanite&igu=1', `${tag}-google-search-igu`);
await visit('humanite', `${tag}-google-typed-humanite`, 6000); // the app's own search (once it exists)
await visit('https://www.google.com/?igu=1', `${tag}-google-home-igu`);
// a search typed in Google's own box, inside the frame
const child = f.childFrames().find(c => c.url().includes('google.'));
if (child) {
  await child
    .locator('textarea[name="q"], input[name="q"]')
    .first()
    .fill('humanite')
    .catch(e => console.log('no box', String(e).slice(0, 80)));
  await child
    .locator('textarea[name="q"], input[name="q"]')
    .first()
    .press('Enter')
    .catch(() => {});
  await page.waitForTimeout(6000);
  await page.screenshot({ path: path.join(out, `${tag}-google-box-search.png`) });
  console.log('box search', child.url());
}
await A.close();
await stopServer();
process.exit(0);
