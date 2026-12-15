// The rich text in the options of Sélection (spec draw-app « Calque texte riche »), when the profile and the host
// write rich texts: a plain text chosen, « Texte riche » (it becomes one, then is written); a rich text chosen,
// « Écrire » (its « Texte » level), its vertical alignment (the profile's `rich.valign`) and « Texte simple » (asked
// first when the plain text would lose something: several styles, a list, a picture); in a compact bar (a narrow
// panel) the last two behind its « ⋯ », « Écrire » left in the bar.
import { editRich, plainLoses, type Layer, type VAlign } from '@slopesque/draw';
import { Button } from '../../../../design';
import { askEditor } from '../store/ask';
import { useEditor, useEditorStore } from '../store/context';
import { frameDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { OptionChoice, OptionsMore } from '../tools/option-parts';
import { makePlain, makeRich, openRich, writesRich } from './session';

const VALIGNS = [
  { value: 'top', icon: 'valignTop', label: 'En haut' },
  { value: 'center', icon: 'valignMiddle', label: 'Au milieu' },
  { value: 'bottom', icon: 'valignBottom', label: 'En bas' },
] as const;

/** « Texte simple »: asked first when the plain text would lose something. */
async function toPlainAsked(store: EditorStore, id: string) {
  const s = store.getState();
  const l = frameDoc(s).layers.find(x => x.id === id);
  if (l?.kind !== 'rich') return;
  const base = s.host.rich?.base;
  if (plainLoses(l, base ? { base } : {})) {
    const yes = await askEditor<boolean>(store, answer => ({
      kind: 'bake',
      title: 'Passer en texte simple ?',
      text: 'Un texte simple n’a qu’un style : la mise en forme, les listes et les images du texte seront perdues.',
      figures: 'Le texte reste, en un seul style.',
      confirm: 'Passer en texte simple',
      answer,
    }));
    if (!yes) return;
  }
  makePlain(store, id);
}

export function RichOptions({ one, compact }: { one: Layer; compact: boolean }) {
  const store = useEditorStore();
  const on = useEditor(writesRich);
  const valign = useEditor(s => s.profile.rich?.valign ?? false);
  if (!on || (one.kind !== 'text' && one.kind !== 'rich')) return null;
  if (one.kind === 'text')
    return (
      <Button size="xs" variant="ghost" tone="glass" icon="textTool" onClick={() => makeRich(store, one.id)}>
        Texte riche
      </Button>
    );
  const setValign = (v: VAlign) => store.getState().apply(editRich(frameDoc(store.getState()), one.id, { valign: v }));
  return (
    <>
      <Button size="xs" icon="pencil" onClick={() => openRich(store, one.id)}>
        Écrire
      </Button>
      <OptionsMore compact={compact}>
        {() => (
          <>
            {valign && (
              <OptionChoice
                label="Alignement vertical"
                value={one.valign}
                choices={VALIGNS}
                compact={false}
                onChange={setValign}
              />
            )}
            <Button size="xs" variant="ghost" tone="glass" onClick={() => void toPlainAsked(store, one.id)}>
              Texte simple
            </Button>
          </>
        )}
      </OptionsMore>
    </>
  );
}
