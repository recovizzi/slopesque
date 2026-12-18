// What the gestures' machine is told of the reading, pure: what it sees (a closed book, turned away, zoomed, a turn
// under way, a portrait view) and the ends it waits for (the arrival, the spring let go, the return to the face).
import { step, type Machine, type View } from '../interaction/interaction-machine.js';
import { rotationIdle, turnedAway } from '../motion/rotation.js';
import type { Reading } from './reading.js';

export function viewOf(r: Reading): View {
  return {
    closed: r.closed !== null,
    turnedAway: turnedAway(r.rotation),
    zoomed: r.zoom.zoom > 1.01,
    busy: r.flipper.turns.some(t => t.motion.kind !== 'peel'),
    portrait: r.portrait,
  };
}

/** The machine told when what it waits for is over. */
export function feedback(m: Machine, r: Reading): Machine {
  const s = m.state.kind;
  const tell = (type: 'arrived' | 'settled' | 'faced') => step(m, { type }, viewOf(r)).machine;
  if (s === 'arrival' && r.arrived) return tell('arrived');
  if (s === 'release' && !r.flipper.turns.some(t => t.motion.kind === 'drag' || t.motion.kind === 'spring'))
    return tell('settled');
  if (s === 'returnFace' && rotationIdle(r.rotation)) return tell('faced');
  return m;
}
