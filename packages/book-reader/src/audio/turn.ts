// The page turn's noise (spec « Bruit de page », « Le bruit de page du livre »): the reader's own rustle
// (`page-turn.ts`), or the book's sound its author chose (`pageTurnSoundId`, at its relative volume), decoded from the
// start since every turn plays it; a chosen sound that can't be read gives the rustle back. Each turn plays it again,
// out of the effects' queue and without ducking: at most its first `TURN_MAX_MS`, cut by a `TURN_FADE_MS` fade; at most
// `TURN_VOICES` at once, a new one fading the oldest out.
import type { ManifestSound } from '@slopesque/book/sound';
import { dataUriBlob } from '../book/manifest.js';
import { PAGE_TURN_URI } from './page-turn.js';
import type { Bus, Clip, Mixer, Voice } from './types.js';

/** The rustle's level; a book's sound plays at its own volume. */
const TURN_GAIN = 0.7;
/** The most of a sound a turn plays, the fade that cuts it, the turns heard at once. */
export const TURN_MAX_MS = 3000;
export const TURN_FADE_MS = 150;
export const TURN_VOICES = 3;
/** What the snapshot's `turnSound` says when the page turns play the reader's own rustle. */
export const RUSTLE = 'rustle';

interface TurnClip {
  clip: Clip;
  gain: number;
  /** The book's sound, or `RUSTLE`. */
  id: string;
}

/** The rustle's bytes (the studio's « Écouter » of the page turn's choice). */
export const rustleBytes = (): Promise<ArrayBuffer> => dataUriBlob(PAGE_TURN_URI).arrayBuffer();

export interface PageTurnOptions {
  mixer: Mixer;
  /** The book's bus (its volume, its muting). */
  into: Bus;
  sound: ManifestSound;
  load(src: string): Promise<ArrayBuffer>;
  /** What it plays changed (the snapshot's `turnSound`). */
  changed(): void;
}

export class PageTurns {
  private clip: Promise<TurnClip | null> | null = null;
  private voices: Voice[] = [];
  /** What the turns played last: a sound's id, `RUSTLE`, null before any. */
  heard: string | null = null;

  constructor(private readonly o: PageTurnOptions) {
    if (o.sound.pageTurnSound) this.clip = this.load();
  }

  /** A turn: its noise, if `active()` still once decoded. */
  play(active: () => boolean): void {
    this.clip ??= this.load();
    void this.clip.then(turn => {
      if (!turn || !active()) return;
      const m = this.o.mixer;
      for (const old of this.voices.splice(0, this.voices.length - TURN_VOICES + 1)) this.fadeOut(old);
      const v = m.play(turn.clip, this.o.into, { loop: false, offsetMs: 0, gain: turn.gain });
      this.voices.push(v);
      if (turn.clip.durationMs > TURN_MAX_MS) m.after(TURN_MAX_MS - TURN_FADE_MS, () => this.fadeOut(v));
      else m.after(turn.clip.durationMs, () => this.end(v));
      if (this.heard === turn.id) return;
      this.heard = turn.id;
      this.o.changed();
    });
  }

  dispose(): void {
    for (const v of this.voices.splice(0)) v.stop();
  }

  private fadeOut(v: Voice): void {
    v.gain.rampTo(0, TURN_FADE_MS);
    this.o.mixer.after(TURN_FADE_MS, () => this.end(v));
  }

  private end(v: Voice): void {
    v.stop();
    this.voices = this.voices.filter(x => x !== v);
  }

  private load(): Promise<TurnClip | null> {
    const { mixer, sound, load } = this.o;
    const id = sound.pageTurnSoundId;
    const own = id === null ? undefined : sound.sounds.find(s => s.id === id);
    const rustle = () =>
      rustleBytes()
        .then(b => mixer.decode(b))
        .then(clip => ({ clip, gain: TURN_GAIN, id: RUSTLE }))
        .catch(() => null);
    if (!own) return rustle();
    return load(own.src)
      .then(b => mixer.decode(b))
      .then(clip => ({ clip, gain: own.volume, id: own.id }))
      .catch(rustle);
  }
}
