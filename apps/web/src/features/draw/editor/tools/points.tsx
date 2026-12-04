// Points (A): the engine's points mode (fabric/points.ts) on the chosen vectors and shapes — every node and its two
// handles, a compound vector's every path —; its gestures come back as the model's node operations (useCanvas, one
// step each; a shape becomes a vector at its first edit). Here: its options bar, the chosen node's kind (angle,
// smooth, symmetric: the glass Segmented), and Suppr, which removes the chosen node (commands.ts).
import { deleteNode, setNodeKind, type NodeKind } from '@slopesque/draw';
import { Segmented } from '../../../../design';
import { nodeOf } from '../engine/nodes';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import type { EditorStore } from '../store/store';
import { defineTool } from './types';

export const NODE_KINDS: readonly { value: NodeKind; label: string; title: string }[] = [
  { value: 'corner', label: 'Angle', title: 'Angle : des poignées libres' },
  { value: 'smooth', label: 'Lisse', title: 'Lisse : des poignées alignées' },
  { value: 'symmetric', label: 'Symétrique', title: 'Symétrique : des poignées alignées, de même longueur' },
];

/** Removes the chosen node (Suppr with Points); false: no node chosen, the key goes on. */
export function deleteChosenNode(store: EditorStore): boolean {
  const s = store.getState();
  const doc = s.history.present;
  if (!s.node || !nodeOf(doc, s.selection, s.node)) return false;
  s.apply(deleteNode(doc, s.node.id, s.node));
  s.set({ node: null });
  return true;
}

function PointOptions() {
  const store = useEditorStore();
  const doc = useDoc();
  const selection = useEditor(s => s.selection);
  const chosen = useEditor(s => s.node);
  const node = nodeOf(doc, selection, chosen);
  if (!chosen || !node) return null;
  return (
    <span className="draw-option">
      <span className="draw-option-label">Point</span>
      <Segmented
        tone="glass"
        label="Type du point"
        value={node.kind}
        options={NODE_KINDS.map(k => ({ ...k }))}
        onChange={kind => store.getState().apply(setNodeKind(doc, chosen.id, chosen, kind))}
      />
    </span>
  );
}

export const pointsTool = defineTool({
  id: 'points',
  label: 'Points',
  icon: 'directSelect',
  group: 'main',
  keys: [{ key: 'a', label: 'Points' }],
  defaults: {},
  engine: { kind: 'points' },
  Options: PointOptions,
  help: {
    body: (
      <>
        <p>
          Un clic sur un vecteur ou une forme montre ses points et leurs poignées. Glisser un point le déplace, glisser
          une poignée courbe le segment ; une forme devient un vecteur à la première retouche.
        </p>
        <p>
          Le type du point choisi se règle dans la barre d’options : Angle (poignées libres), Lisse (alignées),
          Symétrique (alignées, de même longueur). Double-clic sur un segment : un point de plus ; Suppr : le point
          choisi en moins. Un vecteur mixé montre les points de tous ses morceaux.
        </p>
      </>
    ),
  },
});
