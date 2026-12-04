// The help (spec « Aide »), in the card games' rules window (RulesModal, RulesSection, as they are): the principle,
// one section per tool of the profile (from the registry), the shortcuts. A first version: the drawn examples, the
// colours, the layers, the grid, the animation and the export come with M2 (2.20).
import { RulesModal, RulesSection } from '../../../../design';
import { LAYER_SHORTCUTS, LayersHelp } from '../layers/LayersHelp';
import { useEditor, useEditorStore } from '../store/context';
import { keyName, type ToolDef } from '../tools/types';
import { ColourHelp } from './ColourHelp';

/** The editor's own shortcuts, as the help lists them. */
const SHORTCUTS: readonly [string, string][] = [
  ['Ctrl+Z', 'Annuler'],
  ['Ctrl+Maj+Z, Ctrl+Y', 'Rétablir'],
  ['Suppr', 'Supprimer les calques choisis'],
  ['Ctrl+D', 'Dupliquer'],
  ['Flèches (Maj : 10 px)', 'Déplacer d’un pixel'],
  ['Échap', 'Ne plus rien choisir'],
  ['X', 'Échanger les couleurs'],
  ['D', 'Noir et blanc, puis les couleurs d’avant'],
  ['Espace + glisser', 'Déplacer la vue'],
  ['Molette, pincement', 'Zoomer'],
  ['Ctrl+0, Ctrl+1', 'Ajuster, 100 %'],
  ["Ctrl+'", 'La grille'],
  ['?, F1', 'L’aide'],
];

export function HelpWindow({ tools }: { tools: readonly ToolDef[] }) {
  const store = useEditorStore();
  const open = useEditor(s => s.help);
  if (!open) return null;
  return (
    <RulesModal title="Dessin — aide" className="draw-help" onClose={() => store.getState().set({ help: false })}>
      <RulesSection title="Le principe">
        <p>
          Chaque élément est un calque : une forme, un texte, une image, des traits. On le reprend, le déplace et le
          modifie à tout moment ; Annuler revient 50 pas en arrière.
        </p>
      </RulesSection>
      {tools.map(t => (
        <RulesSection key={t.id} title={`${t.label} (${t.keys.map(keyName).join(', ')})`}>
          {typeof t.help.body === 'string' ? <p>{t.help.body}</p> : t.help.body}
        </RulesSection>
      ))}
      <LayersHelp />
      <ColourHelp />
      <RulesSection title="Raccourcis">
        <dl className="draw-keys">
          {[...SHORTCUTS, ...LAYER_SHORTCUTS].map(([keys, what]) => (
            <div key={keys}>
              <dt>
                <kbd>{keys}</kbd>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </RulesSection>
    </RulesModal>
  );
}
