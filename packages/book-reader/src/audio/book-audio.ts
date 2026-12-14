// The book's audio (spec « Le moteur audio reçoit sa sortie », « Frise des ambiances », « Bruitages et atténuation »,
// « File des bruitages », « Bruit de page », « Sons du livre fermé », « Le son après un premier geste », « Pause quand
// on ne regarde plus »; T-272, T-274): it listens to the engine and plays through the mixer it is given. Its graph:
// the book's gain (its volume, its muting) ← the ambiences' bus (the ducking) ← one voice per ambience (its fades),
// and ← the effects, ← the page-turn noise. The rules (which ambience, which effects, the queue) are the pure
// functions of `@slopesque/book/sound`; this class plays them out in time.
import { ambianceAt, soundsForSpread, type ManifestSound } from '@slopesque/book/sound';
import { dataUriBlob } from '../book/manifest.js';
import type { EngineEvent } from '../engine/types.js';
import { ClipCache, nearSounds } from './clips.js';
import { EffectPlayer } from './effects.js';
import { PAGE_TURN_URI } from './page-turn.js';
import type { AudioSnapshot, Bus, Clip, Mixer, Voice } from './types.js';

/** What the audio needs of the engine. */
export interface AudioHost {
  on(listener: (e: EngineEvent) => void): () => void;
  readonly arrived: boolean;
  place(): number[];
}

export interface BookAudioOptions {
  mixer: Mixer;
  sound: ManifestSound;
  /** A sound's bytes from its `src` (a `data:` URI, a path, the studio's storage). */
  load(src: string): Promise<ArrayBuffer>;
  /** The volume to start at (the reader's, remembered; else the author's) and the muting. */
  volume?: number;
  muted?: boolean;
  /** Back from a pause of the engine (its tab hidden), it plays again by itself: a downloaded or published book. In
   *  the studio, it waits for `play()`. */
  resumeOnReturn: boolean;
  /** What its host undoes when it is disposed of (a context of its own closed). */
  cleanup?: () => void;
}

export { DUCK_MS } from './effects.js';
/** The fade of a pause or a resume (ms); the page turns' level. */
export const FADE_MS = 300;
const TURN_GAIN = 0.7;

interface Ambience {
  id: string;
  voice: Voice | null;
}

export class BookAudio {
  private readonly master: Bus;
  private readonly ambiances: Bus;
  private readonly effects: EffectPlayer;
  private readonly clips: ClipCache;
  private readonly volumes: Map<string, number>;
  private readonly listeners = new Set<() => void>();
  private readonly off: () => void;
  private ambience: Ambience | null = null;
  private turnClip: Promise<Clip | null> | null = null;
  private stopping = new Set<Voice>();
  private resumeAt: { id: string; offsetMs: number } | null = null;
  private started = false;
  private pausedBy: 'host' | 'away' | null = null;
  private turns = 0;
  private vol: number;
  private mute: boolean;

  constructor(
    private readonly host: AudioHost,
    private readonly o: BookAudioOptions,
  ) {
    const m = o.mixer;
    this.vol = clamp01(o.volume ?? o.sound.defaultVolume);
    this.mute = !!o.muted;
    this.master = m.bus(null);
    this.master.gain.rampTo(this.level, 0);
    this.ambiances = m.bus(this.master);
    const src = new Map(o.sound.sounds.map(s => [s.id, s.src]));
    this.volumes = new Map(o.sound.sounds.map(s => [s.id, s.volume]));
    this.clips = new ClipCache(m, id => src.get(id), o.load);
    this.effects = new EffectPlayer({
      mixer: m,
      clips: this.clips,
      into: m.bus(this.master),
      ducked: this.ambiances,
      volumes: this.volumes,
      duckRatio: o.sound.duckRatio,
      max: o.sound.effectQueueMax,
      active: () => this.active,
      changed: () => this.changed(),
    });
    this.off = host.on(e => this.handle(e));
    this.prefetch(host.place());
  }

  // —— what the hosts ask ——

  /** The first gesture (a click, a key, a turn): the sound starts where the reader is (never during the arrival). */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.o.mixer.wake();
    if (this.active) this.hear(this.host.place(), true);
    this.changed();
  }

  /** Fade out (300 ms), pause, the waiting effects forgotten: the header's pause, the panel or the tab away. */
  pause(by: 'host' | 'away' = 'host'): void {
    if (this.pausedBy) return;
    this.pausedBy = by;
    this.halt();
    this.changed();
  }

  /** Play again where the reader is: the ambience fades in, the effects' queue stays empty. */
  play(): void {
    if (!this.pausedBy && this.started) return;
    this.pausedBy = null;
    if (!this.started) return this.start();
    if (this.active) {
      const s = soundsForSpread(this.o.sound.cues, this.host.place());
      const at = this.resumeAt?.id === s.ambiance ? this.resumeAt.offsetMs : 0;
      this.setAmbience(s.ambiance, FADE_MS, at);
    }
    this.resumeAt = null;
    this.changed();
  }

  get volume(): number {
    return this.vol;
  }

  get muted(): boolean {
    return this.mute;
  }

  setVolume(v: number): void {
    this.vol = clamp01(v);
    this.master.gain.rampTo(this.level, 50);
    this.changed();
  }

  setMuted(on: boolean): void {
    this.mute = on;
    this.master.gain.rampTo(this.level, 50);
    this.changed();
  }

  /** Called at each change of the snapshot's state (not of its gains); the function returned stops. */
  onChange(f: () => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  snapshot(): AudioSnapshot {
    const amb = this.ambience?.voice ? this.ambience.id : null;
    const effect = this.effects.playing;
    return {
      started: this.started,
      paused: this.pausedBy !== null,
      volume: this.vol,
      muted: this.mute,
      ambiance: amb,
      effect,
      waiting: [...this.effects.queue.waiting],
      audible: this.active && this.level > 0 && (amb !== null || effect !== null),
      gains: {
        master: this.master.gain.value(),
        duck: this.ambiances.gain.value(),
        ambiance: this.ambience?.voice?.gain.value() ?? 0,
      },
      turns: this.turns,
    };
  }

  /** The ambience heard at a page slot (what the studio's header says: « ambiance Forêt »). */
  ambianceAt(slot: number): string | null {
    return ambianceAt(this.o.sound.cues, slot).id;
  }

  dispose(): void {
    this.off();
    for (const v of [this.ambience?.voice, ...this.stopping]) v?.stop();
    this.effects.dispose();
    this.o.mixer.dispose();
    this.listeners.clear();
    this.o.cleanup?.();
  }

  // —— the engine's events ——

  /** The perceived curve of Slopesque's volume (sound-player): the gain is the volume squared. */
  private get level(): number {
    return this.mute ? 0 : this.vol * this.vol;
  }

  private get active(): boolean {
    return this.started && !this.pausedBy && this.host.arrived;
  }

  private handle(e: EngineEvent): void {
    if (e.type === 'place') {
      this.prefetch(e.slots);
      if (this.active) this.hear(e.slots, true);
    } else if (e.type === 'arrived' && this.active) this.hear(this.host.place(), true);
    else if (e.type === 'turn' && this.active && this.o.sound.pageTurnSound) this.pageTurn();
    else if (e.type === 'pause') this.pause('away');
    else if (e.type === 'resume' && this.pausedBy === 'away' && this.o.resumeOnReturn) this.play();
  }

  /** The sounds of a place: its ambience (a fade if it changes), its effects into the queue. */
  private hear(slots: readonly number[], withEffects: boolean): void {
    const s = soundsForSpread(this.o.sound.cues, slots);
    this.setAmbience(s.ambiance, this.o.sound.crossfadeMs, 0);
    if (withEffects) this.effects.add(s.effects);
    this.changed();
  }

  private setAmbience(id: string | null, fadeMs: number, offsetMs: number): void {
    if ((this.ambience?.id ?? null) === id) return;
    if (this.ambience?.voice) this.fadeOut(this.ambience.voice, fadeMs);
    const next: Ambience | null = id ? { id, voice: null } : null;
    this.ambience = next;
    if (!next) return;
    void this.clips.get(next.id).then(clip => {
      if (this.ambience !== next || !clip || !this.active) return;
      next.voice = this.o.mixer.play(clip, this.ambiances, { loop: true, offsetMs, gain: 0 });
      next.voice.gain.rampTo(this.volumes.get(next.id) ?? 1, fadeMs);
      this.changed();
    });
  }

  private pageTurn(): void {
    this.turnClip ??= dataUriBlob(PAGE_TURN_URI)
      .arrayBuffer()
      .then(b => this.o.mixer.decode(b))
      .catch(() => null);
    this.turns++;
    void this.turnClip.then(clip => {
      if (!clip || !this.active) return;
      const v = this.o.mixer.play(clip, this.master, { loop: false, offsetMs: 0, gain: TURN_GAIN });
      this.o.mixer.after(clip.durationMs, () => v.stop());
    });
  }

  /** Everything fades out and stops; the ambience's place in its loop is kept for `play()`. */
  private halt(): void {
    const amb = this.ambience;
    if (amb?.voice) {
      const { clip, offsetMs, startedAt } = amb.voice;
      this.resumeAt = { id: amb.id, offsetMs: (this.o.mixer.now() - startedAt + offsetMs) % clip.durationMs };
      this.fadeOut(amb.voice, FADE_MS);
    }
    this.ambience = null;
    this.effects.clear(v => this.fadeOut(v, FADE_MS));
  }

  private fadeOut(v: Voice, ms: number): void {
    v.gain.rampTo(0, ms);
    this.stopping.add(v);
    this.o.mixer.after(ms, () => {
      v.stop();
      this.stopping.delete(v);
    });
  }

  /** The sounds of the pages near decoded ahead; the others let go. */
  private prefetch(slots: readonly number[]): void {
    const ids = nearSounds(this.o.sound.cues, slots);
    const q = this.effects.queue;
    const kept = new Set([...ids, ...q.waiting]);
    if (this.ambience) kept.add(this.ambience.id);
    if (q.playing) kept.add(q.playing);
    this.clips.keep(kept);
    for (const id of ids) void this.clips.get(id);
  }

  private changed(): void {
    for (const f of this.listeners) f();
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
