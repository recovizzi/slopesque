// The queue of the sound effects (spec « File des bruitages », F-173b, T-274): one plays, the next ones wait and play
// one after the other; at most `max` wait, and a new one past that takes the oldest waiting one's place. An effect
// playing or already waiting is refused (no repeat on a back-and-forth). Pure: the reader's audio holds the state.

export interface EffectQueue {
  /** The effect playing (null: none). */
  playing: string | null;
  /** The effects waiting, oldest first. */
  waiting: readonly string[];
}

export const EMPTY_QUEUE: EffectQueue = { playing: null, waiting: [] };

/** The queue with `id` added (unchanged when refused); `max`: how many may wait (the book's `effectQueueMax`). */
export function enqueueEffect(q: EffectQueue, id: string, max: number): EffectQueue {
  if (q.playing === id || q.waiting.includes(id)) return q;
  const waiting = [...q.waiting, id];
  return { ...q, waiting: waiting.slice(Math.max(0, waiting.length - Math.max(1, max))) };
}

/** The playing effect ended (or there was none): the oldest waiting one plays. */
export function nextEffect(q: EffectQueue): EffectQueue {
  const [first = null, ...rest] = q.waiting;
  return { playing: first, waiting: rest };
}
