// A composition's row in the layers panel (spec « Composition : le temps »): after its name, its badge — « ↻ » (En
// boucle) or « 1× » (Une fois) — that switches how it plays (one step; a locked one: disabled); on its span bar, a
// notch where each loop starts again, the frames past its end hatched (« Une fois »), and its note under it:
// « coupée » (longer than its place), or « 3 images sautées » (it changes faster than its parent) — the model's
// `compCoverage`.
import { compCoverage, spanIndices, type Layer } from '@slopesque/draw';
import { cssVars, Pressable } from '../../../../design';
import { useDoc, useEditorStore } from '../store/context';
import { playCompAs } from './actions';

export function CompBadge({ layer }: { layer: Layer }) {
  const store = useEditorStore();
  if (layer.kind !== 'comp') return null;
  const loop = layer.playback === 'loop';
  const label = loop ? 'En boucle — passer à Une fois' : 'Une fois — passer à En boucle';
  return (
    <Pressable
      className="draw-comp-badge"
      aria-label={label}
      data-tip={label}
      disabled={layer.locked}
      onClick={() => playCompAs(store, layer.id, loop ? 'once' : 'loop')}
    >
      {loop ? '↻' : '1×'}
    </Pressable>
  );
}

/** The note of a composition's bar: « coupée » (its frames past its place are among those never shown: the note
 *  says why), else « 3 images sautées » (it changes faster than its parent), else nothing. */
export function compNote(c: { cut: boolean; skipped: number }): string | null {
  if (c.cut) return 'coupée';
  return c.skipped > 0 ? `${c.skipped} ${c.skipped > 1 ? 'images sautées' : 'image sautée'}` : null;
}

/** A composition's parts of its span bar (anim/SpanBar.tsx), placed on the bar of `n` frames. */
export function CompMarks({ layer }: { layer: Layer }) {
  const doc = useDoc();
  const n = doc.timeline?.frames.length ?? 0;
  if (layer.kind !== 'comp' || n < 2) return null;
  const c = compCoverage(doc, layer);
  const s = spanIndices(doc, layer);
  const to = typeof s === 'object' ? s.to : n - 1;
  const at = (i: number) => Math.min(1, Math.max(0, i / (n - 1)));
  const note = compNote(c);
  return (
    <>
      {c.restarts.map(i => (
        <span key={i} className="draw-comp-notch" style={cssVars({ at: at(i - 0.5) })} />
      ))}
      {c.end !== null && (
        <span
          className="draw-comp-end"
          style={cssVars({ from: at(c.end - 0.5), to: at(to) })}
          title="Dernière image tenue"
        />
      )}
      {note && <span className="draw-comp-note">{note}</span>}
    </>
  );
}
