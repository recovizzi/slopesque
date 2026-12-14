// Where a book's audio plays in the panel (spec « Une seule sortie pour le son des livres », F-178c): the panel's one
// context and its master gain (`lib/sound-output.ts`), so the master volume and « Couper le son de Slopesque » apply to
// the book with no more code, the games' effects volume not. Null where the panel has no Web Audio. The engine's
// `attachAudio(engine, { output: bookOutput(), resumeOnReturn: false, … })` takes it.
import { audioContext, soundOutput } from '../../../lib/sound-output';

export function bookOutput(): { context: AudioContext; node: AudioNode } | null {
  const context = audioContext();
  const node = soundOutput();
  return context && node ? { context, node } : null;
}
