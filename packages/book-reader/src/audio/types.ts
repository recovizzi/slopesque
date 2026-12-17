// The audio's seams: the mixer it plays through (Web Audio in the browser, a virtual one in test mode, the same
// rules) and what it says of itself (the sound control, the header's player of Slopesque, the test API).

/** A decoded sound. */
export interface Clip {
  readonly durationMs: number;
}

/** A gain: read at the mixer's clock, moved by straight ramps. */
export interface Gain {
  value(): number;
  rampTo(value: number, ms: number): void;
}

/** A node sounds go through (its gain), toward the output or another bus. */
export interface Bus {
  readonly gain: Gain;
}

export interface Voice {
  readonly gain: Gain;
  readonly clip: Clip;
  /** Where the sound was in its clip when it started (ms) and when that was (the mixer's clock). */
  readonly offsetMs: number;
  readonly startedAt: number;
  stop(): void;
}

export interface Mixer {
  /** Its clock, ms (the audio context's, or the test's). */
  now(): number;
  /** `f` once `ms` have passed on its clock; the function returned cancels. */
  after(ms: number, f: () => void): () => void;
  decode(bytes: ArrayBuffer): Promise<Clip>;
  /** A bus into another, or into the output (`null`). */
  bus(into: Bus | null): Bus;
  play(clip: Clip, into: Bus, o: { loop: boolean; offsetMs: number; gain: number }): Voice;
  /** A gesture happened: the browser lets it sound now (`AudioContext.resume`). */
  wake(): void;
  dispose(): void;
}

/** What the book's audio is doing. */
export interface AudioSnapshot {
  /** The first gesture came (before it, nothing sounds: the control blinks). */
  started: boolean;
  /** Paused by its host (the tab or the panel away, the header's pause), until it plays again. */
  paused: boolean;
  volume: number;
  muted: boolean;
  /** The ambience playing (its id), the effect playing, the effects waiting. */
  ambiance: string | null;
  effect: string | null;
  waiting: string[];
  /** A sound comes out (an ambience or an effect, not muted, not paused). */
  audible: boolean;
  /** The gains now: the book's, the ambiences' bus (the ducking), the ambience's own (its fades). */
  gains: { master: number; duck: number; ambiance: number };
  /** Page-turn noises played so far. */
  turns: number;
  /** What the page turns play, once one did: the book's effect (its id), or `rustle` (the reader's own). */
  turnSound: string | null;
}
