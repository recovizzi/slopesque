// The compositions' entries of a layer's « ⋯ » (spec « Composition : créer », « le temps », « mixer et figer »), at its
// head: for a composition, « Ouvrir la composition », « En boucle » / « Une fois (puis la dernière image) » (the one
// it plays checked) and « Figer en images »; for other layers, « Animer ce calque » (one) or « Animer ensemble »
// (several), greyed with its reason when it can't be done (« 3 niveaux de composition au plus », « Plages
// différentes »…; a canvas too large: offered, its note proposing « Réduire à 800 px »). Nothing without
// compositions in the profile. Each entry closes the menu as it acts.
import { composeRefusal, planFreeze, type Id } from '@slopesque/draw';
import { MenuItem } from '../../../../design';
import { measureText } from '../fonts/measure';
import { MIX_REASONS } from '../layers/model';
import { refusalLabel } from '../overlay/LimitNote';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { composeLayers, openComp, playCompAs } from './actions';
import { freezeComp } from './bake';

export function CompMenuItems({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const doc = useDoc();
  const profile = useEditor(s => s.profile);
  const level = useEditor(s => s.level);
  if (!profile.comp || !profile.animation) return null;
  const go = (f: () => unknown) => () => {
    onDone();
    void f();
  };
  const one = ids.length === 1 ? doc.layers.find(l => l.id === ids[0]) : undefined;
  if (one?.kind === 'comp') {
    const frozen = planFreeze(doc, one.id, profile, { measure: measureText });
    const why = frozen.kind === 'refused' ? MIX_REASONS[frozen.reason] : null;
    return (
      <>
        <MenuItem icon="layers" onClick={go(() => openComp(store, one.id))}>
          Ouvrir la composition
        </MenuItem>
        <MenuItem checked={one.playback === 'loop'} onClick={go(() => playCompAs(store, one.id, 'loop'))}>
          En boucle
        </MenuItem>
        <MenuItem checked={one.playback === 'once'} onClick={go(() => playCompAs(store, one.id, 'once'))}>
          Une fois (puis la dernière image)
        </MenuItem>
        <MenuItem icon="film" disabled={!!why} tip={why ?? undefined} onClick={go(() => freezeComp(store, one.id))}>
          Figer en images
        </MenuItem>
      </>
    );
  }
  const refusal = composeRefusal(doc, ids, level, profile);
  const why = refusal && refusal.kind !== 'side' ? (refusalLabel(refusal) ?? 'Impossible ici') : null;
  return (
    <MenuItem icon="layers" disabled={!!why} tip={why ?? undefined} onClick={go(() => composeLayers(store, ids))}>
      {ids.length > 1 ? 'Animer ensemble' : 'Animer ce calque'}
    </MenuItem>
  );
}
