// The contrast of a surface, measured (WCAG 2): each text and each icon seen in it, against what is behind it. The
// colours are the browser's (computed, then read back through a canvas: any CSS colour, `color-mix()` included); the
// background is composed from the element up to the page — each ancestor's background, each group opacity — over a
// white and over a black backdrop, the worst of the two kept (a glass is translucent over a drawing of any colour).
// A positioned layer painted under an element by an earlier sibling (the accent round that glides under a pressed
// tool: design/ glide) counts as its background. What is disabled (`:disabled`, `aria-disabled`) is left out (WCAG: no
// minimum for an inactive control), and so is what is not seen or inside `skip`. Measured once the transitions and
// the finite animations are over (a tone just switched, a menu rising). Text needs 4.5:1, an icon 3:1 (WCAG 1.4.3 and 1.4.11).

/** The transitions and finite animations under way in `frame` ended (at most 2 s): what is measured or shot is the
 *  final look. */
export const settled = frame =>
  frame.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter(a => a.effect?.getComputedTiming().endTime !== Infinity)
          .map(a => a.finished.catch(() => {})),
      ),
      new Promise(r => setTimeout(r, 2000)),
    ]),
  );

/** The texts and icons under each element of `selector` (in `frame`) whose contrast is under the minimum. */
export async function lowContrast(frame, selector, { text = 4.5, icon = 3, skip = null } = {}) {
  await settled(frame);
  return frame.evaluate(measure, { selector, skip, min: { text, icon } });
}

/** Everything measured under `selector`: `{ kind, what, ratio }` for each text and icon (the lowest first). */
export async function contrasts(frame, selector, { skip = null } = {}) {
  await settled(frame);
  return frame.evaluate(measure, { selector, skip, min: null });
}

/** A line per failure, for a check's message. */
export const sayLow = low =>
  low
    .slice(0, 6)
    .map(l => `${l.kind} « ${l.what} » ${l.ratio}:1 (${l.fg} on ${l.bg})`)
    .join('; ') + (low.length > 6 ? ` … and ${low.length - 6} more` : '');

// Runs in the page: no import, no closure.
function measure({ selector, skip, min }) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const rgba = css => {
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = '#000';
    g.fillStyle = css;
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  };
  // `a` over `b`, both [r, g, b, alpha] (straight alpha)
  const over = (a, b) => {
    const al = a[3] + b[3] * (1 - a[3]);
    if (al === 0) return [0, 0, 0, 0];
    const ch = i => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / al;
    return [ch(0), ch(1), ch(2), al];
  };
  const lum = c => {
    const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const hex = c =>
    '#' +
    c
      .slice(0, 3)
      .map(v =>
        Math.round(v * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');

  // the parent, out of a shadow root to its host (a web component: the emoji picker)
  const up = e => e.parentElement ?? e.getRootNode().host ?? null;
  const faded = (c, o) => [c[0], c[1], c[2], c[3] * o];
  const contains = (e, x, y) => {
    const r = e.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  /** What a positioned layer `s` paints at (x, y): its backgrounds and its descendants' there, in their order. */
  const layer = (s, x, y) => {
    let paint = [0, 0, 0, 0];
    const visit = (e, o) => {
      if (!contains(e, x, y) && e !== s) return;
      const st = getComputedStyle(e);
      const op = o * Number(st.opacity);
      if (contains(e, x, y)) paint = over(faded(rgba(st.backgroundColor), op), paint);
      for (const k of e.children) visit(k, op);
    };
    visit(s, 1);
    return paint;
  };
  /** The pixel under `el` once composed over `backdrop`, with the ink `fg` drawn on it or not. */
  const pixel = (el, fg, backdrop) => {
    const r = el.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    // from the element up: each one's group (its background, then what it holds) at its own opacity, over the
    // positioned layers its earlier siblings paint under it
    let group = fg ?? [0, 0, 0, 0];
    for (let e = el; e && e.nodeType === 1; e = up(e)) {
      const s = getComputedStyle(e);
      group = faded(over(group, rgba(s.backgroundColor)), Number(s.opacity));
      for (let b = e.previousElementSibling; b; b = b.previousElementSibling)
        if (['absolute', 'fixed'].includes(getComputedStyle(b).position) && contains(b, x, y))
          group = over(group, layer(b, x, y));
    }
    return over(group, backdrop);
  };
  const seen = el => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  };
  const off = el => !!el.closest(':disabled, [aria-disabled="true"]') || (skip && !!el.closest(skip));
  const ink = (el, kind) => {
    const s = getComputedStyle(el);
    if (kind === 'text') return rgba(s.color);
    const paint = s.stroke && s.stroke !== 'none' ? s.stroke : s.fill && s.fill !== 'none' ? s.fill : s.color;
    return rgba(paint);
  };
  const label = el =>
    (
      el.closest('[aria-label]')?.getAttribute('aria-label') ??
      el.closest('button, [role^="menuitem"], [role="tab"]')?.textContent ??
      el.textContent ??
      ''
    )
      .trim()
      .slice(0, 40);

  const items = [];
  // a colour emoji draws its own colours, not the ink: not a text to measure
  const emoji =
    /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}]|\uFE0F|\u200D|\u20E3|\s)+$/u;
  // a root, and the open shadow roots inside it
  const scan = root => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = new Set();
    for (let n = walk.nextNode(); n; n = walk.nextNode())
      if (
        n.textContent.trim() &&
        !emoji.test(n.textContent) &&
        n.parentElement &&
        !n.parentElement.closest('svg, style')
      )
        texts.add(n.parentElement);
    for (const el of texts) items.push({ el, kind: 'text', what: el.textContent.trim().slice(0, 40) });
    for (const el of root.querySelectorAll('svg')) {
      if (el.parentElement?.closest('svg')) continue;
      items.push({ el, kind: 'icon', what: label(el) });
    }
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) scan(el.shadowRoot);
  };
  for (const root of document.querySelectorAll(selector)) {
    scan(root);
    if (root.matches('svg')) items.push({ el: root, kind: 'icon', what: label(root) });
  }
  const out = [];
  for (const { el, kind, what } of items) {
    if (!seen(el) || off(el)) continue;
    const fg = ink(el, kind);
    let worst = Infinity,
      bg = null,
      front = null;
    for (const backdrop of [
      [1, 1, 1, 1],
      [0, 0, 0, 1],
    ]) {
      const under = pixel(el, null, backdrop),
        drawn = pixel(el, fg, backdrop);
      const r = ratio(under, drawn);
      if (r < worst) [worst, bg, front] = [r, under, drawn];
    }
    const r = Math.round(worst * 100) / 100;
    if (min && r >= min[kind]) continue;
    out.push({ kind, what, ratio: r, fg: hex(front), bg: hex(bg) });
  }
  return out.sort((a, b) => a.ratio - b.ratio);
}
