// The colours and the keys: D makes black and white then gives the colours back, X swaps (the swatches' colours read),
// the accent round of the active tool moves after B (it jumps under « réduire les animations »), the keys typed in the
// chat's field are the chat's (no tool chosen, no colour changed).
import { check, until } from '../lib.mjs';
import { blank, boardArea, centre, toHome } from './setup.mjs';

const swatch = (app, role) => app.getByRole('button', { name: `Couleur ${role}` });
const colour = (app, role) => swatch(app, role).evaluate(e => getComputedStyle(e).backgroundColor);
const read = async app => `${await colour(app, 'principale')} / ${await colour(app, 'secondaire')}`;
/** The two colours once their transition is over (two equal reads, 150 ms apart). */
async function pair(app) {
  let last = await read(app);
  for (let i = 0; i < 20; i++) {
    await app.page().waitForTimeout(150);
    const now = await read(app);
    if (now === last) return now;
    last = now;
  }
  return last;
}

/** The round's pieces as one box, and the pressed tool's button box (page coordinates). With `after` (ms): arms the
 *  read for the next keydown instead — taken `after` ms later by the page's own clock, so a host freeze does not
 *  stretch it — and `collect` gives it. */
const boxes = (frame, after) =>
  frame.evaluate(after => {
    const union = els => {
      const rs = els.map(e => e.getBoundingClientRect());
      return {
        l: Math.min(...rs.map(r => r.left)),
        r: Math.max(...rs.map(r => r.right)),
        t: Math.min(...rs.map(r => r.top)),
        b: Math.max(...rs.map(r => r.bottom)),
      };
    };
    const read = () => {
      const column = document.querySelector('.draw-tools');
      return {
        mark: union([...column.querySelectorAll('.glide > i')]),
        on: union([column.querySelector('[aria-pressed="true"]')]),
      };
    };
    if (after === undefined) return read();
    window.__boxesAfterKey = new Promise(done =>
      addEventListener('keydown', () => setTimeout(() => done(read()), after), { once: true, capture: true }),
    );
  }, after);
const collect = frame => frame.evaluate(() => window.__boxesAfterKey);
const onTarget = ({ mark, on }) =>
  Math.abs((mark.t + mark.b) / 2 - (on.t + on.b) / 2) < 2 && Math.abs((mark.l + mark.r) / 2 - (on.l + on.r) / 2) < 2;

export async function colours(p) {
  const app = await blank(p);
  const f = p.frame;
  const c = await centre(boardArea(app));
  await p.page.mouse.click(c.x, c.y); // the editor has the focus, nothing chosen
  const first = await pair(app);
  await p.page.keyboard.press('x');
  await p.page.waitForTimeout(100);
  const [pri, sec] = first.split(' / ');
  check((await pair(app)) === `${sec} / ${pri}`, `draw: X swaps the two colours (${first} → ${await pair(app)})`);
  await p.page.keyboard.press('x');
  await p.page.waitForTimeout(100);
  await p.page.keyboard.press('d');
  await p.page.waitForTimeout(100);
  const bw = await pair(app);
  check(
    /rgb\(0, 0, 0\)/.test(bw) &&
      /rgb\(255, 255, 255\)/.test(bw) &&
      (await app.getByRole('button', { name: /^Reprendre les couleurs d’avant/ }).count()) === 1,
    `draw: D makes black and white (${bw}), the button reads « Reprendre les couleurs d’avant »`,
  );
  await p.page.keyboard.press('d');
  check(await until(async () => (await pair(app)) === first), 'draw: D again gives the colours back');

  // the accent round follows the tool: it jumps when motion is reduced, glides otherwise
  await p.page.emulateMedia({ reducedMotion: 'reduce' });
  await boxes(f, 120);
  await p.page.keyboard.press('b');
  const jumped = await collect(f);
  check(onTarget(jumped), 'draw: B — under reduced motion the accent round is on the brush at once');
  await p.page.emulateMedia({ reducedMotion: 'no-preference' });
  await until(() => f.evaluate(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), 5000);
  await boxes(f, 60);
  await p.page.keyboard.press('v');
  const mid = await collect(f);
  check(!onTarget(mid), 'draw: V — with motion, the round is still on its way 60 ms after the key');
  check(await until(async () => onTarget(await boxes(f)), 5000), 'draw: the round settles under Sélection');
  await toHome(p);
}

/** The chat's field has the keys: b, u and d typed there choose no tool and change no colour. */
export async function chatFocus(p) {
  const app = await blank(p);
  const f = p.frame;
  const field = f.locator('[data-name="text"]');
  const before = await pair(app);
  await field.click();
  await p.page.keyboard.type('bud x');
  check(
    (await field.innerText()).includes('bud x') &&
      (await pair(app)) === before &&
      (await app.getByRole('button', { name: /\(V\)$/ }).getAttribute('aria-pressed')) === 'true',
    'draw: keys typed in the chat’s field stay the chat’s — no tool chosen, no colour changed',
  );
  await field.fill('');
  await toHome(p);
}
