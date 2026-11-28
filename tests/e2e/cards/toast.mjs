// A refused move's Toast at a card table (openspec ui-library, « Un Toast lisible, jamais sur l'information d'une
// scène », « Erreurs visibles là où l'on agit »): a move sent twice in the same task — the second one reaches the
// server after the turn moved on: « Ce n'est pas ton tour. » — then its Toast measured: its box crosses neither my
// side of the table (.cg-me, the floor the table declares) nor its bottom line (the information line: « Tu as : … »,
// « Attends ton tour… »), it is whole inside the panel, its background is glass (translucent ink over a blur; opaque where blur is
// missing), and it is gone
// within 3 s (running time: a frozen host doesn't count).
import { check, shot, until } from '../lib.mjs';

const TEXT = "Ce n'est pas ton tour.";

/** Clicks `first` then `second` (selectors) in one task; checks the Toast that follows, screenshot `name` of it. */
export async function refusedToast({ page, frame }, label, name, first, second = first) {
  await frame.evaluate(
    ([a, b]) => {
      document.querySelector(a).click();
      document.querySelector(b).click();
    },
    [first, second],
  );
  const toast = frame.locator('.toaster .toast', { hasText: TEXT });
  if (!(await until(async () => (await toast.count()) === 1, 5000))) {
    check(false, `${label}: the move sent twice, the second one refused in a Toast (« ${TEXT} »)`);
    return;
  }
  const m = await toast.evaluate(t => {
    const box = e => e.getBoundingClientRect(),
      cross = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const me = document.querySelector('.cg-me'),
      line = me.lastElementChild,
      r = box(t);
    // the background's alpha: rgb() and color(srgb r g b) are opaque; rgba(…, a) and color(… / a) say it
    const bg = getComputedStyle(t).backgroundColor,
      a = bg.match(/\/\s*([\d.]+)\s*\)$/)?.[1] ?? bg.match(/^rgba\([^)]*,\s*([\d.]+)\)$/)?.[1] ?? '1';
    return {
      role: t.getAttribute('role'),
      mine: cross(r, box(me)),
      line: cross(r, box(line)),
      lineText: line.textContent.trim().slice(0, 60),
      gap: Math.round(box(me).top - r.bottom),
      inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0,
      bg,
      alpha: Number(a),
      blur: getComputedStyle(t).backdropFilter,
      blurs: CSS.supports('backdrop-filter', 'blur(1px)'),
    };
  });
  check(m.role === 'alert', `${label}: « ${TEXT} » in an error Toast (role alert)`);
  check(
    !m.line && !m.mine && m.gap >= 0 && m.inside,
    `${label}: the Toast crosses neither the bottom line (« ${m.lineText} ») nor my side: ${m.gap} px above it, whole in the panel`,
  );
  check(
    m.blurs ? m.alpha < 1 && m.alpha >= 0.6 && m.blur.includes('blur(') : m.alpha === 1,
    `${label}: the Toast's background is glass over a blur (${m.bg}, ${m.blur}), opaque without one`,
  );
  await shot(page, name);
  check(await until(async () => (await toast.count()) === 0, 3500), `${label}: the Toast gone within 3 s`);
}
