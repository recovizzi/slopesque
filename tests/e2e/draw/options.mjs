// The tools' option bars in a narrow (360 px) and a low panel: each tool's bar holds its controls (nothing sticks out
// of it, nor of the panel), the brush's smoothing is whole at 60 and 100; and the glass is readable over a white board
// (openspec add-draw-motion, « Verre lisible sur tout fond »: text 4,5:1).
import { check } from '../lib.mjs';
import { settled } from '../contrast.mjs';
import { pane } from './setup.mjs';

/** Every tool of the column by its shortcut (the main ones and the rare ones behind « ⋯ »). */
const TOOLS = [
  ['v', 'Sélection'],
  ['a', 'Points'],
  ['p', 'Plume'],
  ['b', 'Pinceau'],
  ['e', 'Gomme'],
  ['u', 'Formes'],
  ['t', 'Texte'],
  ['m', 'Insérer'],
  ['c', 'Toile et format'],
  ['k', 'Flouter une zone'],
  ['i', 'Pipette'],
];

/** What sticks out of `.draw-options` (or the panel), in px: the elements outside the bar's box, and the bar's scroll. */
const stickingOut = (frame, panel) =>
  frame.evaluate(sel => {
    const bar = document.querySelector(`${sel} .draw-options`);
    if (!bar) return null;
    const r = bar.getBoundingClientRect(),
      p = document.querySelector(sel).getBoundingClientRect();
    const out = [];
    for (const e of bar.querySelectorAll('*')) {
      const b = e.getBoundingClientRect();
      if (b.width && (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1)) {
        // what opens above the bar (a menu, the « ⋯ » panel) is placed on purpose: it only has to stay in the panel
        if (e.closest('.draw-options-panel, .menu, .popover > :not(button)')) continue;
        out.push(`${e.tagName.toLowerCase()}.${e.classList[0] ?? ''}`);
      }
    }
    if (bar.scrollWidth > bar.clientWidth + 1) out.push('scroll');
    if (r.left < p.left - 1 || r.right > p.right + 1) out.push('the bar leaves the panel');
    return out;
  }, panel);

/** The options bar of every tool whole inside its bar and the panel; `name` tells the panel's size. */
export async function optionBars(p, name) {
  const f = p.frame,
    sel = '.app-pane[data-app="draw"]';
  const bad = [];
  for (const [key, label] of TOOLS) {
    await p.page.keyboard.press(key);
    await p.page.waitForTimeout(250);
    const out = await stickingOut(f, sel);
    if (out?.length) bad.push(`${label}: ${out.slice(0, 3).join(', ')}`);
  }
  check(
    bad.length === 0,
    `draw: ${name} — each tool's options hold in their bar${bad.length ? ` (${bad.join('; ')})` : ''}`,
  );
}

/** The brush's smoothing at 60 and at 100: its value whole (not cut) and inside the panel, the bar not wider. */
export async function smoothing(p, name) {
  const app = pane(p.frame);
  await p.page.keyboard.press('b');
  const more = app.getByRole('button', { name: 'Autres réglages' });
  const narrow = (await more.count()) === 1;
  if (narrow) await more.click();
  for (const value of ['60', '100']) {
    const slider = app.getByRole('slider', { name: 'Lissage' });
    await slider.fill(value);
    const shown = app.getByRole('group', { name: 'Lissage' }).getByRole('button', { name: 'Saisir la valeur' });
    const whole = await shown.evaluate(
      (e, v) =>
        e.textContent === v &&
        e.scrollWidth <= e.clientWidth &&
        e.getBoundingClientRect().right <=
          document.querySelector('.app-pane[data-app="draw"]').getBoundingClientRect().right,
      value,
    );
    check(whole, `draw: ${name} — the brush's smoothing reads « ${value} » whole`);
  }
  if (narrow) await more.click(); // closes the panel (Escape would close the editor behind it)
}

const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The glass's title and labels over a pure white board: the contrast of their ink on their glass (its tint at its
 *  opacity, over white — the worst case), the element's own opacity included. */
export async function contrastOverWhite(p, name) {
  await settled(p.frame); // the bar's rise (opacity) is over
  const worst = await p.frame.evaluate(() => {
    const px = css => {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = css;
      g.clearRect(0, 0, 1, 1);
      g.fillRect(0, 0, 1, 1);
      return [...g.getImageData(0, 0, 1, 1).data];
    };
    const lum = ([r, g, b]) => {
      const f = v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const over = (top, a, under) => top.slice(0, 3).map((v, i) => v * a + under[i] * (1 - a));
    const results = [];
    for (const e of document.querySelectorAll(
      '.draw-title, .draw-options .slider-label, .draw-options .draw-option-label',
    )) {
      const glass = e.closest('.glass');
      if (!glass || !e.getBoundingClientRect().width) continue;
      const bg = px(getComputedStyle(glass).backgroundColor);
      const board = over(bg, bg[3] / 255, [255, 255, 255]);
      let opacity = 1;
      for (let n = e; n && n !== document.body; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
      const ink = px(getComputedStyle(e).color);
      const eff = over(ink, (ink[3] / 255) * opacity, board);
      results.push({ cls: e.className, board, eff });
    }
    return results.map(r => ({ cls: r.cls, l1: lum(r.eff), l2: lum(r.board) }));
  });
  const ratios = worst.map(r => ({ cls: r.cls, c: ratio(r.l1, r.l2) }));
  const low = ratios.filter(r => r.c < 4.5);
  check(
    ratios.length > 0 && low.length === 0,
    `draw: ${name} — text on the glass over a white board ≥ 4,5:1 (${ratios.map(r => `${r.cls.split(' ')[0]} ${r.c.toFixed(2)}`).join(', ') || 'nothing measured'})`,
  );
}
