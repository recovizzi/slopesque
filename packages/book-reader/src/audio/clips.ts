// The book's sounds decoded, by id, on demand: the ambience heard and the effects of the pages near (±2 spreads,
// spec T-272) are decoded ahead; the others are let go (an ambience decoded weighs tens of megabytes). A sound that
// can't be loaded or decoded stays silent.
import { ambianceAt, type SlotCue } from '@slopesque/book/sound';
import type { Clip, Mixer } from './types.js';

export class ClipCache {
  private readonly clips = new Map<string, Promise<Clip | null>>();

  constructor(
    private readonly mixer: Mixer,
    private readonly srcOf: (id: string) => string | undefined,
    private readonly load: (src: string) => Promise<ArrayBuffer>,
  ) {}

  get(id: string): Promise<Clip | null> {
    let clip = this.clips.get(id);
    if (!clip) {
      const src = this.srcOf(id);
      clip = src
        ? this.load(src)
            .then(bytes => this.mixer.decode(bytes))
            .catch(() => null)
        : Promise.resolve(null);
      this.clips.set(id, clip);
    }
    return clip;
  }

  /** Only these are kept (the others decoded again if needed). */
  keep(ids: ReadonlySet<string>): void {
    for (const id of [...this.clips.keys()]) if (!ids.has(id)) this.clips.delete(id);
  }

  get ids(): string[] {
    return [...this.clips.keys()];
  }
}

/** The pages ahead and behind whose sounds are decoded in advance (±2 spreads). */
const NEAR = 4;

/** The sounds of the pages near a place: their effects, and the ambiences heard there. */
export function nearSounds(cues: readonly SlotCue[], slots: readonly number[]): Set<string> {
  const ids = new Set<string>();
  if (!slots.length) return ids;
  const lo = Math.min(...slots) - NEAR;
  const hi = Math.max(...slots) + NEAR;
  for (const c of cues) if (c.effect && c.pageIndex >= lo && c.pageIndex <= hi) ids.add(c.effect);
  for (let s = Math.max(0, lo); s <= hi; s++) {
    const a = ambianceAt(cues, s).id;
    if (a) ids.add(a);
  }
  return ids;
}
