// The card table's layers, measured in the page (the results, the tricks seen again over every table piece).
/** The element `sel` is drawn over every piece of the card table on its whole box: at a grid of points (near its
 *  corners, on its edges, its centre), what `document.elementFromPoint` finds is a part of it or no table piece (the
 *  drawer, a toast). Every table piece, a card or chip in flight included, is made hit-testable for the measure only,
 *  in the same task; the announcements, which float over the whole stage (spec), are left out. `watch` (ms): measured
 *  at every frame, from the moment `sel` shows (waited for up to `wait` ms) and for that long — the last cards still
 *  landing on the pile under the results. Not found, or under a piece: false (the piece is logged). */
export const onTop = (frame, sel, { watch = 0, wait = 0 } = {}) =>
  frame
    .evaluate(
      ({ sel, watch, wait }) =>
        new Promise(done => {
          const css = document.createElement('style');
          css.textContent =
            '.cards-stage *:not(.announce-layer, .announce-layer *), .card-fly, .card-fly * { pointer-events: auto !important }';
          const under = el => {
            document.head.append(css);
            const r = el.getBoundingClientRect(),
              xs = [r.left + 16, r.left + r.width / 2, r.right - 16],
              ys = [r.top + 12, r.top + r.height / 4, r.top + r.height / 2, r.bottom - 12],
              bad = xs
                .flatMap(x => ys.map(y => document.elementFromPoint(x, y)))
                .find(h => h && !el.contains(h) && h.closest('.cards-stage, .card-fly'));
            css.remove();
            return bad ? `${bad.tagName.toLowerCase()}.${bad.getAttribute('class')?.replace(/ /g, '.')}` : '';
          };
          const t0 = performance.now();
          let since = 0,
            found = '';
          const tick = now => {
            const el = document.querySelector(sel);
            if (el) {
              since ||= now;
              found ||= under(el);
            }
            if (found || (since ? now - since >= watch : now - t0 >= wait)) return done(since ? found : 'nothing');
            requestAnimationFrame(tick);
          };
          tick(t0);
        }),
      { sel, watch, wait },
    )
    .catch(e => String(e))
    .then(bad => {
      if (bad) console.log(`  (${sel}: under ${bad})`);
      return !bad;
    });
