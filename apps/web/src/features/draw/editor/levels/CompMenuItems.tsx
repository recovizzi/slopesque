// The compositions' entries of a layer's « ⋯ » (spec « Composition : créer », « le temps », « mixer et figer »): in its
// « Animation » section, for a composition « Ouvrir la composition » and « Figer en images », for other layers
// « Animer ce calque » (one) or « Animer ensemble » (several), greyed with its reason when it can't be done (« 3
// niveaux de composition au plus », « Plages différentes »…; a canvas too large: offered, its note proposing « Réduire
// à 800 px »), each closing the menu as it acts; and its « Lecture » section (`CompPlayback`, a composition alone):
// « En boucle | Une fois », one choice (the tip of « Une fois »: « puis la dernière image »), the menu left open.
// Nothing without compositions in the profile.
import { composeRefusal, planFreeze, type Id, type Playback } from '@slopesque/draw';
import { MenuItem, MenuSection, Segmented } from '../../../../design';
import { currentMeasure } from '../fonts/measure';
import { MIX_REASONS } from '../layers/model';
import { refusalReason } from '../overlay/refusals';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { composeLayers, openComp, playCompAs } from './actions';
import { freezeComp } from './bake';

export function CompMenuItems({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const profile = useEditor(s => s.profile);
  const level = useEditor(s => s.level);
  if (!profile.comp || !profile.animation) return null;
  const go = (f: () => unknown) => () => {
    onDone();
    void f();
  };
  const one = ids.length === 1 ? doc.layers.find(l => l.id === ids[0]) : undefined;
  if (one?.kind === 'comp') {
    const frozen = planFreeze(doc, one.id, profile, { measure: currentMeasure() });
    const why = frozen.kind === 'refused' ? MIX_REASONS[frozen.reason] : null;
    return (
      <>
        <MenuItem icon="layers" onClick={go(() => openComp(store, one.id))}>
          Ouvrir la composition
        </MenuItem>
        <MenuItem icon="film" disabled={!!why} tip={why ?? undefined} onClick={go(() => freezeComp(store, one.id))}>
          Figer en images
        </MenuItem>
      </>
    );
  }
  const refusal = composeRefusal(doc, ids, level, profile);
  const why = refusal && refusal.kind !== 'side' ? refusalReason(refusal) : null;
  return (
    <MenuItem icon="layers" disabled={!!why} tip={why ?? undefined} onClick={go(() => composeLayers(store, ids))}>
      {ids.length > 1 ? 'Animer ensemble' : 'Animer ce calque'}
    </MenuItem>
  );
}

const PLAYBACKS: { value: Playback; label: string; title: string }[] = [
  { value: 'loop', label: 'En boucle', title: 'En boucle' },
  { value: 'once', label: 'Une fois', title: 'Une fois (puis la dernière image)' },
];

/** The « Lecture » section of a composition's « ⋯ » (one composition chosen; nothing otherwise). */
export function CompPlayback({ ids }: { ids: readonly Id[] }) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const profile = useEditor(s => s.profile);
  const one = ids.length === 1 ? doc.layers.find(l => l.id === ids[0]) : undefined;
  if (!profile.comp || !profile.animation || one?.kind !== 'comp') return null;
  return (
    <MenuSection title="Lecture">
      <Segmented
        menu
        tone="glass"
        size="xs"
        label="En boucle ou une fois"
        options={PLAYBACKS}
        value={one.playback}
        onChange={v => playCompAs(store, one.id, v)}
      />
    </MenuSection>
  );
}
