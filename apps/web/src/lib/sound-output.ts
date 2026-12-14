// The panel's own sound output (openspec add-sound-player, design.md decisions 4 and 5): one AudioContext for the
// whole panel and its master gain (the master volume, the muting included: masterGain of @slopesque/shared), made at
// the first sound. A sound an app or an activity plays itself (a player of its own, a game's effect) connects to
// `soundOutput()`, never to a context's destination, so the master volume applies to it; a media element of its own
// plays at `its volume × outputGain()`. The sites' media are set by their frame's hook (page × master), not here.
import { masterGain, type SoundSettings } from '@slopesque/shared';

let context: AudioContext | null = null,
  output: GainNode | null = null,
  gain = 1;

/** The master volume changed: the output follows (at once if made). Returns the gain. */
export function setOutputVolume(s: Pick<SoundSettings, 'volume' | 'muted'>): number {
  gain = masterGain(s);
  if (output) output.gain.value = gain;
  return gain;
}

/** The gain a sound of the panel plays at (0 to 1). */
export const outputGain = () => gain;

/** The panel's one context and its output, made at the first call; null where Web Audio is missing. */
function made(): { context: AudioContext; output: GainNode } | null {
  if (typeof AudioContext === 'undefined') return null;
  if (!context || !output) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = gain;
    output.connect(context.destination);
  }
  return { context, output };
}

/** The node to connect a sound of the panel to (made at the first call; null where Web Audio is missing). */
export const soundOutput = (): AudioNode | null => made()?.output ?? null;

/** The panel's context, to decode and schedule a sound that then plays through `soundOutput()` (made at the first
 * call; null where Web Audio is missing): never a second context, never its destination. */
export const audioContext = (): AudioContext | null => made()?.context ?? null;
