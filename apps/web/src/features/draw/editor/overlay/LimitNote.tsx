// The short message of the layer limit (spec « Calques », the mockup's `limit` scene, without an explanation): near
// the tools, « 10 calques au plus (10/10) », « Fermer », and « Mixer… » — it chooses the layers of the kind that could
// not be added, when there are several and the profile mixes, and opens their « ⋯ » (its first entry: « Mixer »).
// Other refusals (an ink layer's strokes, the animation's limits) are said by their own tools.
import type { DrawDocument, EditorProfile, LayerKind } from '@slopesque/draw';
import { Button, Glass } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';

/** The layers « Mixer… » chooses: those of the kind that could not be added, when it is worth mixing them. */
export function mixCandidates(doc: DrawDocument, profile: EditorProfile, kind: LayerKind | null) {
  const mixes = profile.mix.vector || profile.mix.raster;
  const same = kind ? doc.layers.filter(l => l.kind === kind && !l.locked) : [];
  return mixes && same.length > 1 ? same.map(l => l.id) : [];
}

export function LimitNote() {
  const store = useEditorStore();
  const notice = useEditor(s => s.notice);
  const profile = useEditor(s => s.profile);
  const doc = useDoc();
  const r = notice?.refusal;
  if (!notice || (r?.kind !== 'layers' && r?.kind !== 'inkStrokes')) return null; // TODO(M4): the animation's refusals
  const { kind, limit, count } = r;
  const mix = mixCandidates(doc, profile, notice.adding);
  const close = () => store.getState().set({ notice: null });
  return (
    <Glass className="draw-notice" role="status">
      <b>
        {limit} {kind === 'inkStrokes' ? 'traits' : 'calques'} au plus ({count}/{limit})
      </b>
      <span className="draw-notice-buttons">
        <Button tone="glass" variant="ghost" onClick={close}>
          Fermer
        </Button>
        {mix.length > 0 && (
          <Button
            tone="glass"
            icon="mix"
            onClick={() => {
              const s = store.getState();
              s.setTool('select');
              s.select(mix);
              s.set({ notice: null, layersOpen: true, layerMenu: mix.at(-1) ?? null });
            }}
          >
            Mixer…
          </Button>
        )}
      </span>
    </Glass>
  );
}
