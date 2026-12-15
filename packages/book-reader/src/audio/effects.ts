// The effects played out (spec « Bruitages et atténuation », « File des bruitages »; F-173b): once each, over the
// ambience, one after the other through the queue (`enqueueEffect`); while one plays, the ambiences' bus ducks (150 ms
// ramps) and comes back after the last.
import { EMPTY_QUEUE, enqueueEffect, nextEffect, type EffectQueue } from '@slopesque/book/sound';
import type { ClipCache } from './clips.js';
import type { Bus, Mixer, Voice } from './types.js';

export const DUCK_MS = 150;

export interface EffectsOptions {
  mixer: Mixer;
  clips: ClipCache;
  /** Where the effects play, and the bus they duck. */
  into: Bus;
  ducked: Bus;
  volumes: ReadonlyMap<string, number>;
  duckRatio: number;
  max: number;
  /** The audio plays now (started, arrived, not paused). */
  active(): boolean;
  changed(): void;
}

export class EffectPlayer {
  private q: EffectQueue = EMPTY_QUEUE;
  private current: { voice: Voice; cancel: () => void } | null = null;

  constructor(private readonly o: EffectsOptions) {}

  get queue(): EffectQueue {
    return this.q;
  }

  /** The effect sounding now (null while none does, or while it is decoded). */
  get playing(): string | null {
    return this.current ? this.q.playing : null;
  }

  add(ids: readonly string[]): void {
    for (const id of ids) this.q = enqueueEffect(this.q, id, this.o.max);
    this.pump();
  }

  /** The queue emptied, the effect playing handed to `fadeOut`, the ducking undone. */
  clear(fadeOut: (v: Voice) => void): void {
    if (this.current) {
      this.current.cancel();
      fadeOut(this.current.voice);
    }
    this.current = null;
    this.q = EMPTY_QUEUE;
    this.o.ducked.gain.rampTo(1, DUCK_MS);
  }

  dispose(): void {
    this.current?.cancel();
    this.current?.voice.stop();
    this.current = null;
  }

  /** The next effect plays when none does. */
  private pump(): void {
    if (!this.o.active() || this.q.playing !== null || !this.q.waiting.length) return;
    this.q = nextEffect(this.q);
    const id = this.q.playing;
    if (id === null) return;
    void this.o.clips.get(id).then(clip => {
      if (this.q.playing !== id || this.current || !this.o.active()) return;
      if (!clip) return this.end(id);
      const gain = this.o.volumes.get(id) ?? 1;
      const voice = this.o.mixer.play(clip, this.o.into, { loop: false, offsetMs: 0, gain });
      this.o.ducked.gain.rampTo(this.o.duckRatio, DUCK_MS);
      this.current = { voice, cancel: this.o.mixer.after(clip.durationMs, () => this.end(id)) };
      this.o.changed();
    });
  }

  private end(id: string): void {
    if (this.q.playing !== id) return;
    this.current?.voice.stop();
    this.current = null;
    this.q = { playing: null, waiting: this.q.waiting };
    if (!this.q.waiting.length) this.o.ducked.gain.rampTo(1, DUCK_MS);
    this.pump();
    this.o.changed();
  }
}
