// The 3D engine in its lab (`?book-lab&test=1`, the kit build served from the disk: no server, no extension), in its
// test mode, a hard cover, a stapled one (« non relié ») then a perfect bound one (« dos carré collé »): the known
// colours' page within the colour threshold; a page held by hand (taken only in its outer half, still within its dead
// zone, flat when pulled outward, following the hand smoothly); the book's dressing (covers, spine, endpapers; a
// stapled book: no spine) never sent again through the turns; the closed book let go near its back cover or its face,
// settling on it, a page then turned at once by its edge; near its spine's view, a hard cover or a perfect bound one
// settles on it, a stapled one stays turned; a soft cover curls as it turns, like a page; a stapled book's staples at
// the centre spread and on the closed book's fold; a perfect bound book's flat spine, its pages rising at the gutter;
// a turn each way measured frame by frame (`lab-turns.mjs`); the staples never popping through a turn; no block
// showing through the pages at any quality level (`lab-bands.mjs`); the endpapers like pages, nothing but a turning
// leaf over them at any frame (`lab-endpaper.mjs`); no picture loading in view, coming back to an endpaper or a spread
// just left (`lab-reload.mjs`). One step per check (`labColours` … `labReload`, book.mjs), each on the three bindings
// in turn, in one page built once (`labPage`).
import { chromium } from 'playwright';
import { check, SOFT_GL } from '../lib.mjs';
import { api, idle, state } from './engine.mjs';
import { buildKit, KIT_DIST, serveDist } from '../visual/kit-build.mjs';
import { gluedSpine, staples } from './lab-binding.mjs';
import { turnFrames } from './lab-turns.mjs';
import { bands } from './lab-bands.mjs';
import { endpapers } from './lab-endpaper.mjs';
import { noReload } from './lab-reload.mjs';

const ORIGIN = 'http://lab.test';
const MAX_MEAN = 6;
/** The pages of the lab's sample (the page's `pages=`): each binding's book opened with them, whatever the binding
 *  shown before (a perfect bound sample has more), so that a step sees the same book alone or after another. */
const PAGES = 12;

/** In the page: the engine's pointer, by hand (canvas CSS pixels, the test's clock moved 1/60 s between moves). */
const POINTER = () => {
  const e = window.bookLab.engine();
  const t = window.__MPH_TEST__;
  const at = p => {
    if ('x' in p) return p;
    const r = t.getState().pages[p.side];
    // u from the binding, v from the bottom
    return { x: p.side === 'right' ? r.x + p.u * r.w : r.x + (1 - p.u) * r.w, y: r.y + (1 - p.v) * r.h };
  };
  window.labHand = {
    /** The closed book's span on the middle row of the canvas, and where its fore-edge is (by the engine's hits). */
    closedBook() {
      const { w, h } = e.stage.size;
      const xs = [];
      for (let x = 0; x < w; x += 2) {
        const hit = e.hit(x, h / 2);
        if (hit.zone === 'closed') xs.push({ x, edge: hit.edge });
      }
      const edge = xs.filter(p => p.edge).map(p => p.x);
      return { x0: xs[0].x, x1: xs.at(-1).x, y: h / 2, edge: (Math.min(...edge) + Math.max(...edge)) / 2 };
    },
    down(p) {
      const { x, y } = at(p);
      e.send({ type: 'down', id: 1, pointer: 'mouse', x, y, t: e.clock, hit: e.hit(x, y) });
    },
    move(p, ms = 1000 / 60) {
      t.advance(ms);
      const { x, y } = at(p);
      e.send({ type: 'move', id: 1, x, y, t: e.clock, hit: e.hit(x, y), buttons: true });
    },
    up(p) {
      const { x, y } = at(p);
      e.send({ type: 'up', id: 1, x, y, t: e.clock });
      t.advance(0);
    },
  };
};

const hand = (page, verb, p, ms) => api(page, ([v, q, m]) => window.labHand[v](q, m), [verb, p, ms]);
const progress = async page => (await state(page)).turn?.progress ?? null;

/** Spread 2, a press at `from`, moved to each point of `path`. */
async function hold(page, from, path) {
  await api(page, () => window.__MPH_TEST__.goToSpread(2));
  await idle(page);
  await hand(page, 'down', from);
  for (const p of path) await hand(page, 'move', p);
}

async function letGo(page, p) {
  await hand(page, 'up', p);
  await idle(page);
}

async function colours(page) {
  const c = await api(page, () => window.bookLab.colourCheck());
  check(
    c !== null && c.mean <= MAX_MEAN,
    `book lab: the known colours' page (${(await state(page)).binding.kind}), mean ΔE2000 ${c?.mean.toFixed(2)} ≤ ${MAX_MEAN} (max ${c?.max.toFixed(2)})`,
  );
  await idle(page);
}

async function heldPage(page) {
  const right = (u, v = 0.5) => ({ side: 'right', u, v });
  await hold(page, right(0.3), [right(0.25), right(0.15), right(0.05)]);
  const inner = await state(page);
  await letGo(page, right(0.05));
  check(inner.turn === null && inner.position === 2, 'book lab: a page pressed in its inner half is not taken');

  await hold(page, right(0.9), [right(0.95), right(1.05), right(1.2)]);
  const outward = await progress(page);
  const flat = x => x !== null && x < 1e-3;
  await hand(page, 'move', right(0.885));
  await idle(page);
  const dead = await progress(page);
  await hand(page, 'move', right(0.6));
  await idle(page);
  const pulled = await progress(page);
  await letGo(page, right(1));
  check(flat(outward), `book lab: a page pulled outward stays flat (progress ${outward})`);
  check(flat(dead), `book lab: a page moved within its dead zone stays flat (progress ${dead})`);
  check(pulled > 0.05, `book lab: pulled beyond its dead zone, the page lifts (progress ${pulled?.toFixed(3)})`);

  // the hand jumps: the page follows it in a few frames, never at once
  await hold(page, right(0.9), [right(0.8)]);
  await idle(page);
  const from = await progress(page);
  await hand(page, 'move', right(0.3));
  await api(page, () => window.__MPH_TEST__.advance(1000 / 60));
  const first = await progress(page);
  await idle(page);
  const to = await progress(page);
  await letGo(page, right(1));
  const share = (first - from) / (to - from);
  check(
    to > from + 0.1 && share > 0 && share < 0.6,
    `book lab: the page follows a jump of the hand smoothly (${(share * 100).toFixed(0)} % of the way in the first frame)`,
  );
}

async function dressing(page, kind) {
  const kept = s =>
    Object.fromEntries(
      ['p0', 'spine', 'endpaper-front', 'endpaper-back']
        .filter(k => s.textures[k] === 'full')
        .map(k => [k, s.textureIds[k]]),
    );
  const spines = [];
  await api(page, () => window.__MPH_TEST__.goToSpread(1));
  await idle(page);
  const before = kept(await state(page));
  // the cover closed by hand, held halfway: its inside and its wrap still drawn from the same textures
  await hand(page, 'down', { side: 'left', u: 0.95, v: 0.5 });
  for (const u of [0.9, 0.6, 0.3, 0.1]) await hand(page, 'move', { side: 'left', u, v: 0.5 });
  const during = kept(await state(page));
  await letGo(page, { side: 'left', u: 0.1, v: 0.5 });
  for (const p of [3, 6, 0, 1]) {
    await api(page, n => window.__MPH_TEST__.goToSpread(n), p);
    await idle(page);
    spines.push('spine' in (await state(page)).textures);
  }
  const after = kept(await state(page));
  const same = JSON.stringify(before) === JSON.stringify(during) && JSON.stringify(before) === JSON.stringify(after);
  check(
    Object.keys(before).length >= 2 && same,
    `book lab (${kind}): the dressing (${Object.keys(before).join(', ')}) kept in full, never sent again through the turns`,
  );
  if (kind === 'stapled') check(!spines.some(Boolean), 'book lab (stapled): no spine’s texture at any position');
  if (kind === 'perfectBound') check(spines.every(Boolean), 'book lab (perfectBound): its spine’s texture kept');
}

/** The closed book turned by `px` from its middle, held still, let go. */
async function turnClosed(page, px) {
  await api(page, () => window.__MPH_TEST__.goToSpread(0));
  await idle(page);
  const b = await api(page, () => window.labHand.closedBook());
  const mid = { x: (b.x0 + b.x1) / 2, y: b.y };
  await hand(page, 'down', mid);
  for (let i = 1; i <= 10; i++) await hand(page, 'move', { x: mid.x + (px * i) / 10, y: mid.y });
  await hand(page, 'move', { x: mid.x + px, y: mid.y }, 300);
  await letGo(page, { x: mid.x + px, y: mid.y });
  return state(page);
}

async function rotation(page, kind) {
  const tag = kind;
  const spineless = kind === 'stapled';
  // 72° from its face: near the spine's view of a hard cover or a perfect bound one; a stapled book has none
  const side = await turnClosed(page, 160);
  const quarter = Math.abs(Math.abs(side.rotation.yaw) - Math.PI / 2) < 1e-9;
  check(
    spineless ? !quarter && Math.abs(side.rotation.yaw) > 1.1 : quarter,
    `book lab (${tag}): let go 72° from its face, ${spineless ? 'no spine’s view: it stays turned' : 'it settles on its spine’s view'} (yaw ${side.rotation.yaw.toFixed(3)})`,
  );
  const near = await turnClosed(page, 40);
  check(
    near.closed === 'front' && near.rotation.yaw === 0 && near.rotation.pitch === 0,
    `book lab (${tag}): let go 18° from its face, the closed book faces the camera (yaw ${near.rotation.yaw})`,
  );
  const far = await turnClosed(page, 100);
  check(
    Math.abs(far.rotation.yaw) > 0.7,
    `book lab (${tag}): let go 45° from its face, it stays (yaw ${far.rotation.yaw})`,
  );

  const back = await turnClosed(page, 370);
  check(
    back.closed === 'back' && back.rotation.yaw === 0,
    `book lab (${tag}): let go near its back cover, the closed book lies on it (closed « ${back.closed} »)`,
  );
  const b = await api(page, () => window.labHand.closedBook());
  const width = b.x1 - b.x0;
  await hand(page, 'down', { x: b.edge, y: b.y });
  for (const k of [0.2, 0.5, 0.9, 1.4, 1.8]) await hand(page, 'move', { x: b.edge + k * width, y: b.y });
  await letGo(page, { x: b.edge + 1.8 * width, y: b.y });
  const opened = await state(page);
  check(
    opened.closed === null && opened.position < back.position,
    `book lab (${tag}): its back cover opened at once by its edge (${back.position} → ${opened.position})`,
  );
}

/** A soft cover's leaf curled as it turns, like a page (the engine's own material, read in the page). */
async function softCurl(page) {
  await api(page, () => window.__MPH_TEST__.goToSpread(0));
  await idle(page);
  const curl = await api(page, () => {
    const e = window.bookLab.engine();
    e.next();
    window.__MPH_TEST__.advance(400);
    const c = e.meshes.covers;
    return c.kind === 'soft' ? c.front.material.mph.uCurl.value : null;
  });
  await idle(page);
  const s = await state(page);
  check(curl === 1 && s.position === 1, `book lab (soft): its cover curls as it turns, like a page (curl ${curl})`);
}

/** The three bindings, each step looping over them in this order. */
const KINDS = ['hardcover', 'stapled', 'perfectBound'];

/** The lab's page, built once for the lab's steps: the kit built and served from the disk, a SwiftShader browser on
 *  `?book-lab&test=1`, its page errors gathered (read by `closeLab`). */
export async function labPage() {
  buildKit();
  const browser = await chromium.launch({ args: SOFT_GL });
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  // a call bounded by what it does: the slowest waits for every page decoded at 3072 px under SwiftShader
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await serveDist(page, KIT_DIST, ORIGIN);
  await page.goto(`${ORIGIN}/index.html?book-lab&test=1&theme=light&shape=square&bg=solid&pages=${PAGES}`);
  await page.waitForFunction(() => window.__MPH_TEST__ && window.bookLab, null, { timeout: 120000 });
  return { browser, page, errors };
}

/** The lab's book of `kind` shown (opened again only when another binding is shown), still, the hand installed. */
async function labBook(page, kind) {
  if ((await state(page)).binding.kind !== kind) {
    await api(page, ([k, n]) => window.bookLab.open({ binding: { kind: k, finish: 'print' }, pages: n }), [
      kind,
      PAGES,
    ]);
    // a new engine: every picture of the book decoded again under SwiftShader
    await page.waitForFunction(k => window.__MPH_TEST__?.getState().binding.kind === k, kind, { timeout: 120000 });
  }
  await idle(page);
  await page.evaluate(POINTER);
}

/** One of the lab's checks run on each binding in turn. */
const eachBinding = run => async lab => {
  for (const kind of KINDS) {
    await labBook(lab.page, kind);
    await run(lab.page, kind);
  }
};

export const labColours = eachBinding(async (page, kind) => {
  const binding = (await state(page)).binding;
  check(binding.kind === kind, `book lab: the book shown is ${binding.kind}`);
  await colours(page);
});
export const labHand = eachBinding(page => heldPage(page));
export const labDressing = eachBinding(dressing);
export const labRotation = eachBinding(rotation);
/** The binding's objects: the staples (or none), a soft cover curling, the perfect bound book's glued spine and its
 *  pages. */
export const labStaples = eachBinding(async (page, kind) => {
  await staples(page, kind === 'stapled');
  if (kind !== 'hardcover') await softCurl(page);
  if (kind !== 'perfectBound') return;
  await gluedSpine(page);
  const pages = await api(page, () => window.bookLab.engine().dims.sheets * 2);
  check(pages >= 32, `book lab (perfectBound): its sample has the pages a glued spine holds (${pages})`);
});
export const labTurns = eachBinding(turnFrames);
export const labBands = eachBinding(bands);
export const labEndpapers = eachBinding(endpapers);
export const labReload = eachBinding(noReload);

/** The lab's page closed, no error seen in it through its steps. */
export async function closeLab({ browser, errors }) {
  check(errors.length === 0, `book lab: no error in the page${errors.length ? ` (${errors.join(' · ')})` : ''}`);
  await browser.close();
}
