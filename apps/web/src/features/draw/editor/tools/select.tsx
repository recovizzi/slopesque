// Sélection (V): the engine's own mode — choose (a click, Maj + click, a frame), move, turn (Maj: by 15°), resize (a
// locked ratio: by the corners) —; the gesture's end becomes one operation (DrawEditor). Its options: the chosen
// layer's name, its ratio's lock, « Faire évoluer » when the strip is there (motion/EvolveItem.tsx), « Toute
// l'évolution ✕ » while « Déplacer toute l'évolution » is on (motion/WholeMotionItem.tsx), and the rich text's
// (rich/RichOptions.tsx: « Texte riche », « Écrire »…) when the profile and the host write rich texts.
import { setLockRatio } from '@slopesque/draw';
import { IconButton } from '../../../../design';
import { nudgeMove } from '../keymap';
import { EvolveButton } from '../motion/EvolveItem';
import { WholeMotionChip } from '../motion/WholeMotionItem';
import { RichOptions } from '../rich/RichOptions';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import type { OptionsProps } from './option-parts';
import { defineTool } from './types';

/** The arrows' step in the help, in the profile's unit (a book's page: millimetres). */
function NudgeMove() {
  return nudgeMove(useEditor(s => s.profile));
}

function SelectOptions({ compact }: OptionsProps) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const selection = useEditor(s => s.selection);
  const chosen = doc.layers.filter(l => selection.includes(l.id));
  if (!chosen.length) return null;
  const one = chosen.length === 1 ? chosen[0] : null;
  return (
    <>
      <span className="draw-option-name">{one ? one.name : `${chosen.length} calques`}</span>
      {one && (
        <IconButton
          size="sm"
          icon={one.t.lockRatio ? 'ratioLock' : 'ratioFree'}
          label={one.t.lockRatio ? 'Débloquer les proportions' : 'Bloquer les proportions'}
          tip
          pressed={one.t.lockRatio}
          disabled={one.locked}
          onClick={() => store.getState().apply(setLockRatio(doc, one.id, !one.t.lockRatio))}
        />
      )}
      {one && <RichOptions one={one} compact={compact} />}
      <EvolveButton ids={chosen.map(l => l.id)} />
      <WholeMotionChip />
    </>
  );
}

export const selectTool = defineTool({
  id: 'select',
  label: 'Sélection',
  icon: 'cursor',
  group: 'main',
  keys: [{ key: 'v', label: 'Sélection' }],
  defaults: {},
  engine: { kind: 'select' },
  Options: SelectOptions,
  help: {
    body: (
      <>
        <p>
          Un clic choisit un calque, Maj + clic en ajoute un, un cadre tracé à vide en choisit plusieurs. On les déplace
          en les glissant, on les tourne par la poignée du dessus (Maj : par pas de 15°), on les agrandit par les coins.
        </p>
        <p>
          Les flèches déplacent <NudgeMove />. Suppr supprime, Ctrl+D duplique. Une image garde ses proportions tant
          qu’elles sont bloquées ; un calque verrouillé ne bouge pas.
        </p>
      </>
    ),
  },
});
