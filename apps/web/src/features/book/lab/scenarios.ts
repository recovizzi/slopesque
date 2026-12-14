// The lab's replayable scenarios (F-108), for the visual proofs and the e2e: a page turned from its top corner, the
// arrival, a zoom ×2 on spread 2. A scripted pointer moves in real time (or on the test's clock in test mode).
import { engineState, type BookEngine } from '@slopesque/book-reader';

export type Scenario = 'turn-page-3' | 'arrival' | 'zoom-spread-2';

export const SCENARIOS: readonly { id: Scenario; label: string }[] = [
  { id: 'turn-page-3', label: 'Page 3, coin haut' },
  { id: 'arrival', label: 'Arrivée du livre' },
  { id: 'zoom-spread-2', label: 'Zoom ×2, planche 2' },
];

const frame = () => new Promise<number>(r => requestAnimationFrame(r));

/** A pointer dragged from `a` to `b` in `ms` (canvas CSS pixels), then let go. */
async function drag(
  e: BookEngine,
  a: { x: number; y: number },
  b: { x: number; y: number },
  ms: number,
): Promise<void> {
  const t0 = performance.now();
  e.send({ type: 'down', id: 99, pointer: 'mouse', x: a.x, y: a.y, t: e.clock, hit: e.hit(a.x, a.y) });
  for (let k = 0; k < 1;) {
    k = Math.min(1, ((await frame()) - t0) / ms);
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * 30;
    e.send({ type: 'move', id: 99, x, y, t: e.clock, hit: e.hit(x, y), buttons: true });
  }
  e.send({ type: 'up', id: 99, x: b.x, y: b.y, t: e.clock });
}

/** Plays a scenario; `restart` remounts the engine (for the arrival). */
export async function play(id: Scenario, e: BookEngine, restart: () => void): Promise<void> {
  if (id === 'arrival') return restart();
  e.goTo(2);
  await frame();
  await frame();
  const right = engineState(e).pages.right;
  if (!right) return;
  if (id === 'zoom-spread-2') return e.zoomTo(2, null);
  const corner = { x: right.x + right.w * 0.97, y: right.y + right.h * 0.04 };
  await drag(e, corner, { x: right.x - right.w * 0.9, y: right.y + right.h * 0.1 }, 900);
}
