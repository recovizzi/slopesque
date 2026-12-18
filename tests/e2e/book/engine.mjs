// The 3D engine's test API (`window.__MPH_TEST__`, its test mode) from a page or a frame: the calls every book step
// makes — run in the page, its state, waiting for it to be still, a spread shown at once.

/** `fn(arg)` run in the page or frame `f`. */
export const api = (f, fn, arg) => f.evaluate(fn, arg);
/** The engine's state (`getState()`). */
export const state = f => f.evaluate(() => window.__MPH_TEST__.getState());
/** Resolves once nothing moves (`whenIdle()`). */
export const idle = f => f.evaluate(() => window.__MPH_TEST__.whenIdle());
/** The spread `position` shown at once (`goToSpread`). */
export const goTo = (f, position) => f.evaluate(n => window.__MPH_TEST__.goToSpread(n), position);

/** A page of the lab made small while `run` goes, then given back its size: under SwiftShader every frame is drawn, at
 *  a cost of its pixels; what the engine keeps on the GPU does not depend on it. */
export async function small(page, run) {
  const size = page.viewportSize();
  await page.setViewportSize({ width: 280, height: 200 });
  await idle(page);
  try {
    return await run();
  } finally {
    await page.setViewportSize(size);
    await idle(page);
  }
}
