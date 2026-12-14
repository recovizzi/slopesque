// The quality levels (spec § 4.11, T-100, T-101), pure: what each level draws, the level to start with, and the
// adaptive step down — when the mean frame time stays over the budget for 2 s, one level less, never back up by
// itself in the session.

export type Quality = 'high' | 'medium' | 'low';

export interface QualitySpec {
  /** The pixel ratio at most. */
  dpr: number;
  /** Bloom; SMAA; vignette and grain. */
  bloom: boolean;
  smaa: boolean;
  finish: boolean;
  /** The sheets' grid. */
  segments: [number, number];
  /** The backgrounds' particles, as a part of their count. */
  particles: number;
}

export const QUALITY: Readonly<Record<Quality, QualitySpec>> = {
  high: { dpr: 2, bloom: true, smaa: true, finish: true, segments: [48, 12], particles: 1 },
  medium: { dpr: 1.5, bloom: true, smaa: true, finish: false, segments: [32, 8], particles: 0.7 },
  low: { dpr: 1, bloom: false, smaa: false, finish: false, segments: [24, 6], particles: 0.4 },
};

/** The high level's grid follows the preset (48 × 12 by default); the others keep their ratio to it. */
export function segmentsFor(q: Quality, preset: [number, number]): [number, number] {
  const [x, y] = QUALITY[q].segments;
  return [Math.max(4, Math.round((preset[0] * x) / 48)), Math.max(2, Math.round((preset[1] * y) / 12))];
}

const LOWER: Readonly<Record<Quality, Quality | null>> = { high: 'medium', medium: 'low', low: null };

/** The level to start with: the panel's, a phone's, or the default. */
export function initialQuality(
  q: { default: Quality; mobileDefault: Quality; panelDefault: Quality },
  where: { panel: boolean; mobile: boolean },
): Quality {
  return where.panel ? q.panelDefault : where.mobile ? q.mobileDefault : q.default;
}

/** The frame times of the last 2 s: when their mean passes the budget, a level down. */
export interface Governor {
  level: Quality;
  samples: { t: number; ms: number }[];
}

export const newGovernor = (level: Quality): Governor => ({ level, samples: [] });

const WINDOW_MS = 2000;

/** A frame drawn at `t` that took `ms` (from the previous one, while the loop runs at full speed). */
export function sampleFrame(g: Governor, t: number, ms: number, budgetMs: number): Governor {
  const samples = [...g.samples.filter(s => t - s.t < WINDOW_MS), { t, ms }];
  const span = t - samples[0]!.t;
  const mean = samples.reduce((a, s) => a + s.ms, 0) / samples.length;
  const lower = LOWER[g.level];
  if (span >= WINDOW_MS - 50 && mean > budgetMs && lower) return { level: lower, samples: [] };
  return { level: g.level, samples };
}

/** A pause of the loop (nothing moved): the samples start again. */
export const pauseGovernor = (g: Governor): Governor => ({ level: g.level, samples: [] });
