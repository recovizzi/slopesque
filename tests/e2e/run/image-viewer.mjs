// The image viewer (openspec: add-image-viewer): Léa (A) sends a picture with a text; Hugo (B) opens it by a click —
// the dimmed backdrop over the drawer and the stage, not the header —; the wheel zooms around the pointer (the chat
// under it doesn't scroll, the page doesn't zoom; ctrl + wheel neither), a drag pans it, a click on the picture beyond
// its rest place doesn't close, a double click covers the area then puts it back; the backdrop, Escape (opened with
// Entrée) and the ✕ close it, the focus back on the thumbnail. Then the places of its controls for a small and a large
// picture, the minimum size, the info box always open (image-viewer-places.mjs); rotation, copy, download, a reply and
// reactions, the picture removed while Hugo looks at it (image-viewer-actions.mjs). Captures: dark (Hugo), light,
// 360 px.
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png, say, scheme, smallPanel, closeSmall, overflows, tipSaying } from './helpers.mjs';
import { viewerActions } from './image-viewer-actions.mjs';
import { controlsPlaced, viewerPlaces } from './image-viewer-places.mjs';

const VIEWER = '.lightbox.viewer';
const rectOf = (frame, sel) =>
  frame.locator(sel).evaluate(e => {
    const r = e.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  });
/** The rect of `sel` once it stops moving (its transition run). */
export async function settled(frame, sel) {
  let last = null,
    now = null;
  await until(async () => {
    now = await rectOf(frame, sel);
    const same = last && ['left', 'top', 'width', 'height'].every(k => Math.abs(now[k] - last[k]) < 0.5);
    last = now;
    return same;
  });
  return now;
}
/** The panel's frame offset in its page (the mouse moves in page coordinates). */
const offsetOf = async frame => {
  const b = await (await frame.frameElement()).boundingBox();
  return { x: b.x, y: b.y };
};
export const open = async (b, msg) => {
  await msg.locator('.msg-open > img').click(); // the picture (its button takes the width, only the picture clicks)
  return until(async () => (await b.frame.locator(`${VIEWER}:not(.is-leaving) .viewer-pic`).count()) === 1);
};
export const closed = b => until(async () => (await b.frame.locator(VIEWER).count()) === 0);
/** What is under a point of the panel: in the viewer or not. */
const inViewer = (frame, x, y) =>
  frame.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.lightbox'), [x, y]);

export async function imageViewer({ A, B, a, b }) {
  await chooseFile(a.frame, 'col.png', await png(a.frame, 1200, 800, '#7b2cbf'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1);
  await say(a.frame, 'la vue depuis le col');
  const msg = b.frame.locator('.msg', { hasText: 'la vue depuis le col' }).last();
  check(
    await until(async () => await msg.locator('img.msg-image').evaluate(i => i.complete && i.naturalWidth > 0), 8000),
    'viewer: Hugo gets Léa’s picture',
  );
  const id = await msg.getAttribute('data-msg');

  // ---- opened by a click: a named dialog, the backdrop over the drawer and the stage, not over the header
  check(await open(b, msg), 'viewer: a click on the picture opens the viewer');
  const dialog = b.frame.getByRole('dialog', { name: 'Image de Léa' });
  check((await dialog.getAttribute('aria-modal')) === 'true', 'viewer: a modal dialog named « Image de Léa »');
  const [drawer, stage, header] = await Promise.all(['.drawer-left', '.stage', '.bar'].map(s => rectOf(b.frame, s)));
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  check(
    (await inViewer(b.frame, drawer.left + 20, drawer.top + drawer.height / 2)) &&
      (await inViewer(b.frame, ...mid(stage))) &&
      !(await inViewer(b.frame, ...mid(header))),
    'viewer: the backdrop dims the left drawer and the stage; the header stays clear',
  );
  const rest = await settled(b.frame, '.viewer-pic');
  check(
    rest.width > 300 && Math.abs(rest.width / rest.height - 1.5) < 0.02,
    'viewer: the picture big, its proportions kept',
  );
  await b.frame.locator('.viewer-actions [aria-label="Copier l\'image"]').hover();
  const tip = await tipSaying(b.frame, t => t === "Copier l'image");
  check(!!tip?.inside, 'viewer: its buttons say their name in the library’s tooltip');
  await b.frame.locator('.lightbox-scrim').hover({ position: { x: 4, y: 200 } }); // the pointer on the backdrop
  await shot(b.page, '02z-viewer-dark');
  check((await overflows(b.frame, VIEWER)).length === 0, 'viewer: nothing overflows the panel');

  // ---- the wheel zooms around the pointer; neither the chat nor the page moves
  const chatTop = () => b.frame.locator('.chat-stage .chat').evaluate(u => u.scrollTop);
  const before = await chatTop();
  const zoomLevel = () => b.page.evaluate(() => devicePixelRatio);
  const dpr = await zoomLevel();
  const at = { x: rest.width * 0.3, y: rest.height * 0.4 };
  await b.frame.locator('.viewer-pic').hover({ position: at });
  await b.page.mouse.wheel(0, -400);
  const zoomed = await settled(b.frame, '.viewer-pic');
  const fx = (rest.left + at.x - zoomed.left) / zoomed.width,
    fy = (rest.top + at.y - zoomed.top) / zoomed.height;
  check(
    zoomed.width > rest.width * 1.5 && Math.abs(fx - 0.3) < 0.02 && Math.abs(fy - 0.4) < 0.02,
    `viewer: the wheel zooms the picture around the pointer (${fx.toFixed(3)}, ${fy.toFixed(3)})`,
  );
  await b.page.keyboard.down('Control');
  await b.page.mouse.wheel(0, -60); // a touchpad's pinch
  await b.page.keyboard.up('Control');
  const pinched = await settled(b.frame, '.viewer-pic');
  check(
    pinched.width > zoomed.width && (await zoomLevel()) === dpr && (await chatTop()) === before,
    'viewer: ctrl + wheel zooms the picture too; the page never zooms, the chat never scrolls',
  );

  // ---- a drag pans it; a click on the picture beyond its rest place doesn't close
  const o = await offsetOf(b.frame);
  const start = { x: o.x + rest.left + rest.width / 2, y: o.y + rest.top + rest.height / 2 };
  await b.page.mouse.move(start.x, start.y);
  await b.page.mouse.down();
  await b.page.mouse.move(start.x + 70, start.y + 40, { steps: 6 });
  await b.page.mouse.up();
  const panned = await settled(b.frame, '.viewer-pic');
  check(
    Math.abs(panned.left - pinched.left - 70) < 3 && Math.abs(panned.top - pinched.top - 40) < 3,
    'viewer: a drag pans the zoomed picture',
  );
  const out = { x: rest.left - 6, y: rest.top + rest.height / 2 }; // beyond its rest place, on the picture zoomed
  const onPic = await b.frame.evaluate(
    ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.viewer-pic'),
    [out.x, out.y],
  );
  await b.page.mouse.click(o.x + out.x, o.y + out.y);
  check(
    onPic && (await b.frame.locator(`${VIEWER}:not(.is-leaving)`).count()) === 1,
    'viewer: a click on the zoomed picture beyond its rest place doesn’t close it',
  );
  await shot(b.page, '02z-viewer-zoomed-dark');

  // ---- a double click: back to rest, then covering the area, then back
  await b.frame.locator('.viewer-pic').dblclick();
  const back = await settled(b.frame, '.viewer-pic');
  await b.frame.locator('.viewer-pic').dblclick();
  const covered = await settled(b.frame, '.viewer-pic'),
    area = await rectOf(b.frame, VIEWER);
  check(
    Math.abs(back.width - rest.width) < 1 &&
      covered.left <= area.left + 1 &&
      covered.top <= area.top + 1 &&
      covered.left + covered.width >= area.left + area.width - 1 &&
      covered.top + covered.height >= area.top + area.height - 1,
    'viewer: a double click puts it back at rest, another covers the whole dimmed area',
  );
  await shot(b.page, '02z-viewer-cover-dark');
  await b.frame.locator('.viewer-pic').dblclick();
  check(Math.abs((await settled(b.frame, '.viewer-pic')).width - rest.width) < 1, 'viewer: again: back at rest');

  // ---- closing: the backdrop (the focus back on the thumbnail), Escape (opened with Entrée), the ✕
  await b.page.mouse.click(o.x + drawer.left + 20, o.y + drawer.top + drawer.height * 0.6);
  check(await closed(b), 'viewer: a click on the backdrop closes it');
  check(
    await until(() => b.frame.evaluate(() => document.activeElement?.classList.contains('msg-open'))),
    'viewer: the focus back on the thumbnail',
  );
  await b.page.keyboard.press('Enter');
  check(
    await until(async () => (await b.frame.locator(VIEWER).count()) === 1),
    'viewer: the thumbnail focused, Entrée opens it',
  );
  await b.page.keyboard.press('Escape');
  check(await closed(b), 'viewer: Escape closes it');
  await open(b, msg);
  await b.frame.locator('.viewer-close button').click();
  check(await closed(b), 'viewer: the ✕ closes it');

  // ---- light, and 360 px
  await scheme(b, 'light');
  await open(b, msg);
  await settled(b.frame, '.viewer-pic');
  await shot(b.page, '02z-viewer-light');
  await b.page.keyboard.press('Escape');
  await closed(b);
  await scheme(b, 'dark');
  const small = await smallPanel(B);
  const smallMsg = small.frame.locator(`.msg[data-msg="${id}"]`);
  await open(small, smallMsg);
  await settled(small.frame, '.viewer-pic');
  const narrow = await overflows(small.frame, VIEWER);
  check(narrow.length === 0, `viewer at 360 px: nothing overflows (${narrow.join(', ')})`);
  check(
    await controlsPlaced(small.frame),
    'viewer at 360 px: the ✕, the actions and the pills inside the area, placed from the reference box',
  );
  await shot(small.page, '02z-viewer-360-dark');
  await small.page.keyboard.press('Escape');
  await closeSmall(small, b);

  await viewerPlaces({ a, b, msg, open, closed, settled });
  await viewerActions({ A, B, a, b, msg, id });
}
