// « Faire évoluer » (spec « Évolution : faire évoluer un calque »): in the « ⋯ » of a layer (`EvolveItem`, after
// « Animer ce calque ») and, when the strip is there, in Sélection's options bar (`EvolveButton`); on the chosen layers,
// one or several (a group: the same evolution for all) — greyed with its reason when one of them is locked or already
// evolving, named when there are several. Only with a profile whose animation has evolutions; a still project becomes
// animated by it (motion/start.ts).
import { evolveBlock, type DrawDocument, type EditorProfile, type Id } from '@slopesque/draw';
import { IconButton, MenuItem } from '../../../../design';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { evolve } from './start';

/** Whether « Faire évoluer » is offered for these layers (null: not by this profile), and why it can't be done: for
 *  several, the first that could not evolve alone, named (« Calque verrouillé : Ballon », « Évolue déjà : Ballon »). */
export function evolveEntry(
  view: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
): { reason: string | null } | null {
  if (!profile.animation?.evolution || !ids.length) return null;
  if (ids.some(id => !view.layers.some(l => l.id === id))) return { reason: 'Aucun calque' };
  const block = evolveBlock(view, ids);
  if (!block) return { reason: null };
  const why = block.why === 'locked' ? 'Calque verrouillé' : 'Évolue déjà';
  return { reason: ids.length > 1 ? `${why} : ${block.name}` : why };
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
        evolve(store, ids);
      }}
    >
      Faire évoluer
    </MenuItem>
  );
}

/** Sélection's options bar: « Faire évoluer » the chosen layers, when the strip is there and one of them at least does
 *  not evolve yet. */
export function EvolveButton({ ids }: { ids: readonly Id[] }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const profile = useEditor(s => s.profile);
  const entry = doc.timeline ? evolveEntry(doc, ids, profile) : null;
  const chosen = doc.layers.filter(l => ids.includes(l.id));
  if (!entry || !chosen.length || chosen.every(l => l.motion)) return null;
  return (
    <IconButton
      size="sm"
      icon="keyframe"
      label={
        entry.reason ? `Faire évoluer : ${entry.reason[0].toLowerCase()}${entry.reason.slice(1)}` : 'Faire évoluer'
      }
      tip
      disabled={!!entry.reason}
      onClick={() => evolve(store, ids)}
    />
  );
}
