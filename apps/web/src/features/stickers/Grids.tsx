// The grids of the Stickers et emoji app (openspec add-stickers-app, « Grille, recherche et tri »): the room's stickers
// or emoji in the order chosen (an emoji's name under it, the part searched marked), the « GIF » badge on an animated
// one; a click opens its sheet. Empty: how to add some; a search that finds nothing: a way to clear it.
import { LIBRARY_LIMITS, type EmojiView, type MemberView, type StickerView } from '@slopesque/shared';
import { Button, EmptyState, ImageGrid, Note } from '../../design';
import { dayOf, searchEmoji, searchText, whoName } from './model';

interface Common {
  members: readonly MemberView[];
  me: string;
  canAdd: boolean;
  onAdd: () => void;
}

export function StickerGrid({
  list,
  full,
  onOpen,
  members,
  me,
  canAdd,
  onAdd,
}: Common & { list: StickerView[]; full: boolean; onOpen: (id: string) => void }) {
  if (!list.length)
    return (
      <EmptyState
        icon="sticker"
        framed
        className="lib-empty"
        action={
          <Button size="sm" icon="plus" disabled={!canAdd} onClick={onAdd}>
            Ajouter des stickers
          </Button>
        }
      >
        <b>Aucun sticker dans ce salon pour l’instant.</b>
        <br />
        Ajoute des images (jusqu’à {LIBRARY_LIMITS.stickers}) : le bouton Ajouter, ou glisse-les ici, ou colle-les
        (Ctrl+V). Tout le salon pourra les envoyer.
      </EmptyState>
    );
  return (
    <>
      {full && (
        <Note tone="alert" className="lib-full">
          La bibliothèque est pleine : {LIBRARY_LIMITS.stickers} stickers sur {LIBRARY_LIMITS.stickers}. Supprime un
          sticker pour en ajouter un autre.
        </Note>
      )}
      <ImageGrid
        className="lib-grid lib-sticker-grid"
        items={list}
        alt="Sticker"
        title={s => `Ajouté par ${whoName(s.by, members, me)} le ${dayOf(s.at)}`}
        itemProps={s => ({ 'data-sticker': s.id })}
        onPick={s => onOpen(s.id)}
      />
    </>
  );
}

/** A name, the part searched marked. */
function Marked({ name, q }: { name: string; q: string }) {
  const at = q ? name.indexOf(q) : -1;
  if (at < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, at)}
      <mark>{q}</mark>
      {name.slice(at + q.length)}
    </>
  );
}

export function EmojiGrid({
  list,
  full,
  query,
  onClear,
  onOpen,
  members,
  me,
  canAdd,
  onAdd,
}: Common & {
  list: EmojiView[];
  full: boolean;
  query: string;
  onClear: () => void;
  onOpen: (id: string) => void;
}) {
  if (!list.length)
    return (
      <EmptyState
        icon="smile"
        framed
        className="lib-empty"
        action={
          <Button size="sm" icon="plus" disabled={!canAdd} onClick={onAdd}>
            Ajouter des emoji
          </Button>
        }
      >
        <b>Aucun emoji du salon pour l’instant.</b>
        <br />
        Un emoji du salon s’écrit <code>:nom:</code> dans le chat. Ajoute une image carrée (jusqu’à{' '}
        {LIBRARY_LIMITS.emoji} emoji) : le bouton Ajouter, ou glisse-la ici, ou colle-la.
      </EmptyState>
    );
  const q = searchText(query),
    shown = searchEmoji(list, query);
  if (!shown.length)
    return (
      <EmptyState
        icon="smile"
        className="lib-empty"
        action={
          <Button variant="ghost" size="sm" onClick={onClear}>
            Effacer la recherche
          </Button>
        }
      >
        Aucun emoji ne s’appelle « {q} » dans ce salon.
      </EmptyState>
    );
  return (
    <>
      {full && !q && (
        <Note tone="alert" className="lib-full">
          La bibliothèque est pleine : {LIBRARY_LIMITS.emoji} emoji sur {LIBRARY_LIMITS.emoji}. Supprime un emoji pour
          en ajouter un autre.
        </Note>
      )}
      {q && (
        <Note className="lib-found">
          {shown.length} emoji sur {list.length}
        </Note>
      )}
      <ImageGrid
        className="lib-grid lib-emoji-grid"
        items={shown.map(e => ({ ...e, src: e.url }))}
        alt={e => `:${e.name}:`}
        title={e => `:${e.name}: · ajouté par ${whoName(e.by, members, me)} le ${dayOf(e.at)}`}
        caption={e => <Marked name={e.name} q={q} />}
        itemProps={e => ({ 'data-emoji': e.name })}
        onPick={e => onOpen(e.id)}
      />
    </>
  );
}
