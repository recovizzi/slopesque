// Scripted turns sampled frame by frame (60 a second), for every binding: clicks (one, two, a riffle), drags let go
// (past their half, before it, flicked). No frame shows the turning page under the page below, nor an opening at the
// gutter; a turn ends without a jump nor a jerk, and settles: past its middle it comes down without rising again, most
// of the way before its last part.
import { describe, expect, it } from 'vitest';
import type { BookDims } from '../book/layout.js';
import { Reading } from '../engine/reading.js';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, perfectDims, stapledDims } from '../test-support.js';
import { dragTo, release, turnProgress } from '../turns/flipper.js';
import { leafPoses, leavesOf } from '../turns/leaf-pose.js';
import { checkLeaves, movedBetween, type LeavesCheck } from './turn-check.js';

const FRAME = 1000 / 60;
const SEGMENTS: [number, number] = [48, 12];
const BOOKS: [string, () => BookDims][] = [
  ['hard cover', () => dims(6)],
  ['soft cover', () => stapledDims(6)],
  ['perfect bound', () => perfectDims(24)],
];

/** A click; two clicks a little apart; four, quickly (a riffle); a drag let go past its half; let go before it (it
 *  comes back); a flick (a short drag let go fast). */
const SCENARIOS = ['click', 'quick', 'riffle', 'drag', 'short', 'flick'] as const;
type Scenario = (typeof SCENARIOS)[number];

interface Frame extends LeavesCheck {
  /** The first turn's progress (null: none turning). */
  p: number | null;
  /** How far the leaves that ended their turn in this frame (landed, or came back) moved (cm; null: none). */
  end: number | null;
  /** How far the first turn's leaf moved since the frame before (cm; null: it ended before). */
  lead: number | null;
}

/** A hand dragging the leaf from its fore edge, `steps` frames of `step` (a share of its width) each. */
function drag(r: Reading, d: BookDims, dir: 1 | -1, steps: number, step: number): void {
  r.dragStart(dir, { x: d.W * 0.95, y: d.H * 0.5 });
  for (let i = 1; i <= steps; i++) {
    r.flipper = dragTo(r.flipper, { x: d.W * (0.95 - i * step), y: d.H * (0.5 + 0.01 * i) });
    r.step(FRAME, 1.6);
  }
}

/** A turn played from the spread `start`, each frame measured. */
function play(d: BookDims, scenario: Scenario, start: number, dir: 1 | -1, landing = DEFAULT_PRESET.curl.landing) {
  const preset = { ...DEFAULT_PRESET, curl: { ...DEFAULT_PRESET.curl, landing } };
  const r = new Reading(d, preset, { start: 0, reduced: false });
  r.goTo(start);
  r.step(FRAME, 1.6);
  const clicks = { click: 1, quick: 2, riffle: 4 } as Partial<Record<Scenario, number>>;
  for (let k = 0; k < (clicks[scenario] ?? 0); k++) {
    if (k > 0) for (let i = 0; i < (scenario === 'quick' ? 12 : 4); i++) r.step(FRAME, 1.6);
    r.turn(dir);
  }
  if (scenario === 'drag') drag(r, d, dir, 15, 0.09);
  if (scenario === 'short') drag(r, d, dir, 6, 0.06);
  if (scenario === 'flick') drag(r, d, dir, 3, 0.05);
  if (scenario === 'drag' || scenario === 'short') r.flipper = release(r.flipper, r.settings, { x: -30, y: 0 });
  if (scenario === 'flick') r.flipper = release(r.flipper, r.settings, { x: -40 * d.W, y: 0 });
  const lead = r.flipper.turns[0]?.leaf ?? -1;
  let ended = false;
  const frames: Frame[] = [];
  let before = leafPoses(d, leavesOf(r, SEGMENTS));
  let lastEnd = -1;
  // until 30 frames after the last turn ended (nothing in flight), at most 150 frames
  for (let i = 0; i < 150 && !(lastEnd >= 0 && !r.flipper.turns.length && i - lastEnd > 30); i++) {
    const events = r.step(FRAME, 1.6);
    const now = leavesOf(r, SEGMENTS);
    const poses = leafPoses(d, now);
    const t = r.flipper.turns[0];
    const done = events.filter(e => e.type === 'land' || e.type === 'back').map(e => e.leaf);
    frames.push({
      ...checkLeaves(d, now),
      p: t ? turnProgress(t) : null,
      end: done.length ? movedBetween(d, before, poses, done) : null,
      lead: ended ? null : movedBetween(d, before, poses, [lead]),
    });
    if (done.length) lastEnd = i;
    ended ||= done.includes(lead);
    before = poses;
  }
  return frames;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

// every pose of every frame of every binding: CPU-bound, a few seconds alone, more on a loaded machine
describe('a turn, frame by frame', { timeout: 30_000 }, () => {
  for (const [name, book] of BOOKS)
    it(`${name}: never under the page below, no opening at the gutter, an end without a jump`, () => {
      const d = book();
      for (const scenario of SCENARIOS)
        // a click from both ends and the middle, the other scenarios from the middle
        for (const start of scenario === 'click'
          ? [2, Math.floor(d.leaves / 2), d.leaves - 2]
          : [Math.floor(d.leaves / 2)])
          for (const dir of [1, -1] as const) {
            const frames = play(d, scenario, start, dir);
            const at = `${scenario} from ${start}, ${dir}`;
            expect(Math.max(...frames.map(f => f.under)), at).toBeLessThanOrEqual(0.001);
            expect(Math.max(...frames.map(f => f.gap)), at).toBeLessThanOrEqual(0.001);
            const ends = frames.flatMap(f => (f.end === null ? [] : [f.end]));
            expect(ends.length, at).toBeGreaterThanOrEqual(1);
            // the frames measured run on well after the last turn ends (the moment a gap at the gutter was seen)
            const last = frames.length - 1 - [...frames].reverse().findIndex(f => f.end !== null);
            expect(frames.length - 1 - last, at).toBeGreaterThanOrEqual(30);
            expect(Math.max(...ends), at).toBeLessThan(0.05);
            // to its end, the leaf never moves at once more than twice as far as it did in the frames before
            const lead = frames.flatMap(f => (f.lead === null ? [] : [f.lead]));
            for (let i = Math.max(5, lead.length - 15); i < lead.length; i++)
              expect(lead[i], `${at}, frame ${i}`).toBeLessThanOrEqual(
                Math.max(2 * median(lead.slice(i - 5, i)), 0.02),
              );
          }
    });
});

/** How a turn by itself settles: its height over the pages after its middle, frame by frame. */
function settling(d: BookDims, landing?: number) {
  const frames = play(d, 'click', Math.floor(d.leaves / 2), 1, landing).filter(f => f.p !== null && f.p >= 0.5);
  const peak = Math.max(...frames.map(f => f.standing));
  const drops = frames.slice(1).map((f, i) => ({ p: f.p ?? 1, drop: frames[i]!.standing - f.standing }));
  const steepest = drops.reduce((a, b) => (b.drop > a.drop ? b : a));
  const late = Math.max(...frames.filter(f => (f.p ?? 1) >= 0.9).map(f => f.standing));
  return { frames, peak, drops, steepest, late };
}

describe('the end of a turn', () => {
  for (const [name, book] of BOOKS)
    it(`${name}: comes down from its middle on, never rising again, slowing into its landing`, () => {
      const s = settling(book());
      expect(s.peak).toBeGreaterThan(4);
      expect(Math.min(...s.drops.map(d => d.drop))).toBeGreaterThan(-0.01);
      // the fastest of its descent before its last quarter, the last tenth close to the page
      expect(s.steepest.p).toBeLessThan(0.75);
      expect(s.late / s.peak).toBeLessThan(0.15);
    });

  it('a fold kept up to the last tenth would end in a drop: the measure tells it', () => {
    const s = settling(dims(6), 0.1);
    expect(s.steepest.p).toBeGreaterThan(0.8);
    expect(s.late / s.peak).toBeGreaterThan(0.3);
  });

  it('on time: a turn by itself lands after the preset’s duration, lying within a millimetre of the page well before', () => {
    const frames = play(dims(6), 'click', 3, 1);
    const landed = frames.findIndex(f => f.end !== null) + 1;
    const lying = frames.findIndex(f => f.p !== null && f.p > 0.5 && f.standing < 0.1) + 1;
    expect(landed * FRAME).toBeLessThan(DEFAULT_PRESET.curl.autoFlipMs + 3 * FRAME);
    expect(lying * FRAME).toBeLessThan(0.85 * DEFAULT_PRESET.curl.autoFlipMs);
  });
});
