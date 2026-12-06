// The short message of a limit reached (spec « Calques », « Pinceau et calque d'encre », « Animation », the mockup's
// `limit` scene): near the tools, the limit in a few words — « 10 calques au plus (10/10) », « 500 traits au plus (500/500) »,
// « 150 images au plus », « 20 s au plus », « 800 px au plus pour une animation », « Ce projet dépasse 40 Mo. » —, « Fermer », and for the layers'
// limit « Mixer… »: it chooses the layers of the kind that could not be added, when there are several and the profile
// mixes, and opens their « ⋯ » (its first entry: « Mixer »); for a canvas too large to animate, « Réduire à 800 px »
// (anim/animate.ts; a composition's: levels/actions.ts, its notice's `retry`). An animation refused as such says
// nothing here.
import type { DrawDocument, EditorProfile, LayerKind, Refusal } from '@slopesque/draw';
import { Button, Glass } from '../../../../design';
import { animate } from '../anim/animate';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';

/** The layers « Mixer… » chooses: those of the kind that could not be added, when it is worth mixing them. */
export function mixCandidates(doc: DrawDocument, profile: EditorProfile, kind: LayerKind | null) {
  const mixes = profile.mix.vector || profile.mix.raster;
  const same = kind ? doc.layers.filter(l => l.kind === kind && !l.locked) : [];
  return mixes && same.length > 1 ? same.map(l => l.id) : [];
}

/** A refusal in a few words (null: nothing to say). */
export function refusalLabel(r: Refusal): string | null {
  switch (r.kind) {
    case 'layers':
      return `${r.limit} calques au plus (${r.count}/${r.limit})`;
    case 'allLayers':
      return `${r.limit} calques au plus dans le projet (${r.count}/${r.limit})`;
    case 'inkStrokes':
      return `${r.limit} traits au plus (${r.count}/${r.limit})`;
    case 'frames':
      return `${r.limit} images au plus`;
    case 'duration':
      return `${r.limit / 1000} s au plus`;
    case 'side':
      return `${r.limit} px au plus pour une animation`;
    case 'bytes':
      return `Ce projet dépasse ${Math.round(r.limit / (1024 * 1024))} Mo.`;
    case 'depth':
      return `${r.limit} niveaux de composition au plus`;
    case 'steps':
      return `${r.limit} étapes au plus`;
    case 'between':
      return 'Image intermédiaire — modifiez le Début ou la Fin';
    case 'locked':
      return 'Un calque est verrouillé';
    case 'spans':
      return 'Plages différentes';
    case 'stillLevel':
      return 'Un calque animé se colle dans une animation';
    case 'animation':
    case 'comp':
      return null;
  }
}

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
