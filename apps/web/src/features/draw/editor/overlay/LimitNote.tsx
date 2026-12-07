// The short message of a limit reached (spec « Calques », « Pinceau et calque d'encre », « Animation »): near the tools, the limit in a few words — « 10 calques au plus (10/10) », « 500 traits au plus (500/500) »,
// « 150 images au plus », « 20 s au plus », « 800 px au plus pour une animation », « Ce projet dépasse 40 Mo. » —, « Fermer », and for the layers'
// limit « Mixer… »: it chooses the layers of the kind that could not be added, when there are several and the profile
// mixes, and opens their « ⋯ » (its first entry: « Mixer »); for a canvas too large to animate, « Réduire à 800 px »
// (anim/animate.ts; a composition's: levels/actions.ts, its notice's `retry`). An animation refused as such says
// nothing here.
import { Button, Glass } from '../../../../design';
import { animate } from '../anim/animate';
import { mixCandidates } from '../layers/model';
import { refusalLabel } from './refusals';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';

export function LimitNote() {
  const store = useEditorStore();
  const notice = useEditor(s => s.notice);
  const profile = useEditor(s => s.profile);
  const doc = useFrameDoc();
  const label = notice && refusalLabel(notice.refusal);
  if (!notice || !label || notice.refusal.kind === 'between') return null; // between two steps: motion/BetweenChip.tsx
  const layers = notice.refusal.kind === 'layers' || notice.refusal.kind === 'allLayers';
  const mix = layers ? mixCandidates(doc, profile, notice.adding) : [];
  const close = () => store.getState().set({ notice: null });
  return (
    <Glass className="draw-notice" role="status">
      <b>{label}</b>
      <span className="draw-notice-buttons">
        <Button tone="glass" variant="ghost" onClick={close}>
          Fermer
        </Button>
        {notice.refusal.kind === 'side' && (
          <Button tone="glass" icon="resize" onClick={notice.retry ?? (() => animate(store, true))}>
            Réduire à {notice.refusal.limit} px
          </Button>
        )}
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
