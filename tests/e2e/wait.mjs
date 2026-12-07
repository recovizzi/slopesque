// The checks of a suite and the waits of its steps. `until` counts the time this process really ran.
let failed = 0;
export const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`);
  if (!ok) failed++;
};
export const failures = () => failed;
// The time this process really ran: a host that freezes for seconds (a paused virtual machine) must not use up a wait
// while nothing could happen, the browsers and the server frozen too — each tick counts for at most 250 ms.
let ran = 0,
  last = performance.now();
setInterval(() => {
  const now = performance.now();
  ran += Math.min(now - last, 250);
  last = now;
}, 50).unref();
const running = () => ran + Math.min(performance.now() - last, 250);

/** Polls `fn` until it is true, for `ms` of running time (see above); false when it never was. */
export const until = async (fn, ms = 5000) => {
  const end = running() + ms;
  while (running() < end) {
    try {
      if (await fn()) return true;
    } catch {
      /* not yet */
    }
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
};

/** Sleeps `ms` of running time (as `until` counts it): a host freeze does not shorten the wait. */
export const quiet = ms => until(() => false, ms);

/** True when `fn` stays true for `ms` of running time (a check that something does NOT happen). */
export async function holds(fn, ms) {
  let ok = true;
  await until(async () => {
    if (!(await fn())) ok = false;
    return !ok;
  }, ms);
  return ok;
}
