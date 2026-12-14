// The book's sound plan as the reader reads it (the manifest's `sound`): cues by page slot instead of page id, each
// sound by where its MP3 is. The preview, the downloads and the publication build it the same way.
import type { SoundPlan, Sound } from '../schema/sound.js';
import type { ManifestSound } from './timeline.js';

/** `pageIds`: the book's pages in order (the cover, the interior pages, the back cover: the index is the slot);
 *  `src`: where a sound's MP3 is (a `data:` URI, a path, a fingerprint). `null` when the book makes no sound at all. */
export function manifestSound(
  plan: SoundPlan,
  pageIds: readonly string[],
  src: (s: Sound) => string,
): ManifestSound | null {
  if (!plan.sounds.length && !plan.pageTurnSound) return null;
  const slotOf = new Map(pageIds.map((id, i) => [id, i]));
  const cues = plan.cues.flatMap(c => {
    const pageIndex = slotOf.get(c.pageId);
    return pageIndex === undefined
      ? []
      : [{ pageIndex, ambiance: c.ambianceSoundId, silence: c.silence, effect: c.effectSoundId }];
  });
  return {
    sounds: plan.sounds.map(s => ({ id: s.id, src: src(s), kind: s.kind, volume: s.volume })),
    cues: cues.sort((a, b) => a.pageIndex - b.pageIndex),
    crossfadeMs: plan.crossfadeMs,
    duckRatio: plan.duckRatio,
    effectQueueMax: plan.effectQueueMax,
    pageTurnSound: plan.pageTurnSound,
    defaultVolume: plan.defaultVolume,
  };
}
