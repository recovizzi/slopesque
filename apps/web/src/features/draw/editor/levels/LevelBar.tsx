// The level bar (spec « Composition : entrer et appliquer »): in a composition, at the top left in the place of the
// title, the trail of the levels « ‹ Projet › Personnage › Bouche » (design/ Breadcrumb: a link goes up to its level)
// and the main action « ✓ Appliquer » (back to the parent, its tip naming it: « Appliquer à Projet (Échap) »). Narrow:
// « ‹ Bouche », the dots of the levels the profile allows (●●○) and « ✓ Appliquer ». Nothing in the project.
import { Breadcrumb, Button } from '../../../../design';
import { compAt } from '@slopesque/draw';
import { useEditor, useEditorStore } from '../store/context';
import { rootDoc } from '../store/levels';

/** The trail's names: « Projet », then each composition down to the open one (its name, or « Composition »). */
export function levelNames(s: Parameters<typeof rootDoc>[0] & { level: readonly string[] }): string[] {
  const doc = rootDoc(s);
  return ['Projet', ...s.level.map((_, i) => compAt(doc, s.level.slice(0, i + 1))?.name || 'Composition')];
}

export function LevelBar({ narrow }: { narrow: boolean }) {
  const store = useEditorStore();
  const names = useEditor(s => (s.level.length ? levelNames(s).join('\u0000') : ''));
  const depth = useEditor(s => s.profile.comp?.depth ?? 0);
  if (!names) return null;
  const items = names.split('\u0000');
  const parent = items[items.length - 2];
  return (
    <Breadcrumb
      className="draw-levels"
      label="Niveaux"
      items={items}
      compact={narrow}
      levels={depth + 1}
      onSelect={rank => store.getState().enterLevel(store.getState().level.slice(0, rank))}
      action={
        <Button
          size="xs"
          icon="check"
          data-tip={`Appliquer à ${parent} (Échap)`}
          onClick={() => store.getState().leaveLevel()}
        >
          Appliquer
        </Button>
      }
    />
  );
}
