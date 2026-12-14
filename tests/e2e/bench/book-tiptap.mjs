// The scaled-editor bench (book M0, task 0.6): the Texte riche editor (Tiptap) inside a container scaled by CSS
// `transform: scale(k)` — 0.33 (a page seen small), 1 (the control), 1.5 (zoomed) — in Chromium and Firefox. Measured:
// - click-to-place: a click on the left quarter of each of 12 characters of a line puts the caret before it (the
//   offset), and the caret's drawn position (a collapsed range's rectangle) is within a pixel of the character's edge;
// - selection: a drag from a character to another selects exactly the text between;
// - typing: the caret follows the typed text (its rectangle against the last character's right edge);
// - popovers: the « @ » suggestions open under the caret (their distance from it), the link dialog (Ctrl+K) opens within
//   the stage.
// Usage: node bench/book-tiptap.mjs [--browser chromium|firefox] [--shots <dir>]
import { arg, browsersAsked } from './book-common.mjs';
import { serveLab } from './lab/serve.mjs';

const SCALES = [0.33, 1, 1.5];
const SHOTS = arg('shots', null);

/** In the page: the first body paragraph's text node and the screen rectangle of its character `i`. */
const charRect = i => {
  const p = document.querySelector('.ProseMirror p');
  const node = p.firstChild;
  const r = document.createRange();
  r.setStart(node, i);
  r.setEnd(node, i + 1);
  const b = r.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
};
const caret = () => {
  const s = getSelection();
  const r = s.getRangeAt(0).cloneRange();
  r.collapse(true);
  const rects = r.getClientRects();
  const b = rects.length ? rects[0] : r.getBoundingClientRect();
  return { x: b.x, y: b.y, h: b.height, offset: s.anchorOffset, text: s.toString() };
};

const lab = await serveLab(Number(arg('port', 24200)));
const report = {};
try {
  for (const [name, type] of browsersAsked()) {
    const browser = await type.launch();
    report[name] = {};
    for (const scale of SCALES) {
      const page = await browser.newPage({ viewport: { width: 800, height: 620 } });
      page.on('pageerror', e => console.error('pageerror:', e.message));
      await page.goto(`${lab.url}/tiptap.html?scale=${scale}`);
      await page.waitForSelector('.ProseMirror p');
      await page.waitForTimeout(500);
      const r = { click: { n: 0, offsetOk: 0, caretErrPx: [] } };
      const samples = [2, 8, 15, 24, 33, 41, 50, 58, 66, 74, 83, 90];
      for (const i of samples) {
        const c = await page.evaluate(charRect, i);
        await page.mouse.click(c.x + c.w * 0.25, c.y + c.h / 2);
        const k = await page.evaluate(caret);
        r.click.n++;
        if (k.offset === i) r.click.offsetOk++;
        // a character that starts a wrapped line: the caret may be drawn at the end of the line above (not an error)
        if (Math.abs(k.y - c.y) < c.h / 2) r.click.caretErrPx.push(Math.abs(k.x - c.x));
        else r.click.wrapped = (r.click.wrapped ?? 0) + 1;
      }
      r.click.caretErrPx = Math.round(Math.max(...r.click.caretErrPx) * 100) / 100;
      // selection: from character 12 to character 40 (left quarters): "…" the characters 12..39
      const a = await page.evaluate(charRect, 12);
      const b = await page.evaluate(charRect, 40);
      await page.mouse.move(a.x + a.w * 0.25, a.y + a.h / 2);
      await page.mouse.down();
      await page.mouse.move((a.x + b.x) / 2, a.y + a.h / 2, { steps: 5 });
      await page.mouse.move(b.x + b.w * 0.25, b.y + b.h / 2, { steps: 5 });
      await page.mouse.up();
      const text = (await page.evaluate(caret)).text;
      const expected = await page.evaluate(() => document.querySelector('.ProseMirror p').textContent.slice(12, 40));
      r.selection = { ok: text === expected, got: text.length, expected: expected.length };
      // typing at the end of the line
      await page.keyboard.press('End');
      await page.keyboard.type('XYZ');
      const end = await page.evaluate(() => {
        const node = document.querySelector('.ProseMirror p').firstChild;
        const at = node.data.indexOf('XYZ') + 3;
        const rg = document.createRange();
        rg.setStart(node, at - 1);
        rg.setEnd(node, at);
        const last = rg.getBoundingClientRect();
        const s = getSelection().getRangeAt(0).cloneRange();
        s.collapse(true);
        const c = s.getClientRects()[0] ?? s.getBoundingClientRect();
        return { caretX: c.x, textRight: last.right };
      });
      r.typing = { dx: Math.round((end.caretX - end.textRight) * 100) / 100 };
      // « @ » suggestions under the caret
      await page.keyboard.type(' @');
      await page.waitForSelector('.emoji-suggest', { timeout: 3000 }).catch(() => {});
      r.suggest = await page.evaluate(() => {
        const el = document.querySelector('.emoji-suggest');
        if (!el) return null;
        const s = getSelection().getRangeAt(0).cloneRange();
        s.collapse(true);
        const c = s.getClientRects()[0] ?? s.getBoundingClientRect();
        const p = el.getBoundingClientRect();
        return {
          dxFromCaret: Math.round(p.x - c.x),
          dyBelowCaret: Math.round(p.y - (c.y + c.height)),
          w: Math.round(p.width),
          h: Math.round(p.height),
          inStage: p.x >= 0 && p.right <= 800 && p.y >= 0 && p.bottom <= 620,
        };
      });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/tiptap-${name}-${scale}-suggest.png` });
      await page.keyboard.press('Escape');
      for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
      // the link dialog
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(300);
      r.linkDialog = await page.evaluate(() => {
        const el = document.querySelector('[role="dialog"]');
        if (!el) return null;
        const p = el.getBoundingClientRect();
        return { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.width), h: Math.round(p.height) };
      });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/tiptap-${name}-${scale}-link.png` });
      report[name][scale] = r;
      await page.close();
    }
    await browser.close();
  }
} finally {
  lab.stop();
}
console.log(JSON.stringify(report, null, 1));
