// « Faire évoluer » (spec « Évolution : faire évoluer un calque »): in the « ⋯ » of a layer (`EvolveItem`, after
// « Animer ce calque ») and, when the strip is there, in Sélection's options bar (`EvolveButton`); one layer at a
// time — greyed with its reason when several are chosen, the layer locked or already evolving. Only with a profile
// whose animation has evolutions; a still project becomes animated by it (motion/start.ts).
import type { DrawDocument, EditorProfile, Id } from '@slopesque/draw';
import { IconButton, MenuItem } from '../../../../design';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { evolve } from './start';

/** Whether « Faire évoluer » is offered for these layers (null: not by this profile), and why it can't be done. */
export function evolveEntry(
  view: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
): { reason: string | null } | null {
  if (!profile.animation?.evolution || !ids.length) return null;
  const one = ids.length === 1 ? view.layers.find(l => l.id === ids[0]) : undefined;
  const reason =
    ids.length > 1
      ? 'Un calque à la fois'
      : !one
        ? 'Aucun calque'
        : one.locked
          ? 'Calque verrouillé'
          : one.motion
            ? 'Évolue déjà'
            : null;
  return { reason };
}

export function EvolveItem({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const profile = useEditor(s => s.profile);
  const entry = evolveEntry(doc, ids, profile);
  if (!entry) return null;
  return (
    <MenuItem
      icon="keyframe"
      disabled={!!entry.reason}
      tip={entry.reason ?? undefined}
      onClick={() => {
        onDone();
        evolve(store, ids[0]);
      }}
    >
      Faire évoluer
    </MenuItem>
  );
}

/** Sélection's options bar: « Faire évoluer » the chosen layer, when the strip is there and it does not evolve yet. */
export function EvolveButton({ id }: { id: Id }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const profile = useEditor(s => s.profile);
  const entry = doc.timeline ? evolveEntry(doc, [id], profile) : null;
  const layer = doc.layers.find(l => l.id === id);
  if (!entry || !layer || layer.motion) return null;
  return (
    <IconButton
      size="sm"
      icon="keyframe"
      label={entry.reason ? `Faire évoluer : ${entry.reason.toLowerCase()}` : 'Faire évoluer'}
      tip
      disabled={!!entry.reason}
      onClick={() => evolve(store, id)}
    />
  );
}
