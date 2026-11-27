// Renders the panel's DOMs saved by an e2e run (E2E_DOM=<dir>: one <screen>.json per screenshot, with its viewport and
// colour scheme) with a given CSS: one <screen>.png each. Deterministic: the same markup gives the same picture — the
// page's scripts and stylesheet links left out, the CSS inlined, animations paused at their start, transitions off, no
// caret, nothing fetched (an image of the extension is broken the same way on both sides).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { fontEnv } from './font.mjs';

const FREEZE =
  '*,*::before,*::after{animation-play-state:paused!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}';
const page = (html, css) =>
  html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*rel="stylesheet"[^>]*>/g, '')
    .replace('</head>', `<style>${css}</style><style>${FREEZE}</style></head>`);

/** The saved DOMs of a folder, by name. */
export const doms = dir =>
  fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.json'))
    .sort();

/** Renders every DOM of `domDir` with `css` into `outDir` (emptied first); the count of pictures. */
export async function renderDoms(domDir, css, outDir) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ env: await fontEnv() });
  const names = doms(domDir);
  for (const f of names) {
    const dom = JSON.parse(fs.readFileSync(path.join(domDir, f), 'utf8'));
    const ctx = await browser.newContext({
      viewport: { width: dom.w, height: dom.h },
      colorScheme: dom.dark ? 'dark' : 'light',
      locale: 'fr-FR',
    });
    const p = await ctx.newPage();
    await p.route('**/*', r => r.abort());
    await p.setContent(page(dom.html, css), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(100);
    await p.screenshot({ path: path.join(outDir, f.replace(/\.json$/, '.png')) });
    await ctx.close();
  }
  await browser.close();
  return names.length;
}
