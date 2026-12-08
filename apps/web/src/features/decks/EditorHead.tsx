// The head of an opened creation (openspec: add-decks-app), the same for the three editors: the way back to the
// felt, the sheet's title, the creation's name in a field (32 characters), the editor's own pieces (`children`: a
// trump set's count and « Importer des images… »), then « Dupliquer » (ten creations at most) and « Supprimer » for a
// creation already saved.
import type { ReactNode } from 'react';
import { DECK_NAME_MAX, type DeckView } from '@slopesque/shared';
import { IconButton, TextInput } from '../../design';
import { change } from './store';

interface Props {
  /** The way back's label (« Mes dos de cartes »). */
  back: string;
  /** The sheet's title, before the name (none for a trump set: its name is its title). */
  title?: string;
  name: string;
  /** What the name field is (« Nom du jeu »). */
  nameLabel: string;
  /** What the buttons say it is (« ce jeu », « ce dos »). */
  what: string;
  /** null: a new creation, not saved yet (nothing to duplicate or delete). */
  design: DeckView | null;
  full: boolean;
  onName: (name: string) => void;
  /** The name kept when the field is left (or at Enter); else at the editor's own « Enregistrer ». */
  onRename?: () => void;
  onBack: () => void;
  onDelete: () => void;
  children?: ReactNode;
}

export function EditorHead(p: Props) {
  const { design } = p;
  return (
    <div className="dk-head">
      <IconButton icon="chevronLeft" label={p.back} onClick={p.onBack} />
      {p.title && <b className="dk-sheet-title">{p.title}</b>}
      <TextInput
        className="dk-title-input"
        value={p.name}
        maxLength={DECK_NAME_MAX}
        aria-label={p.nameLabel}
        onChange={e => p.onName(e.target.value)}
        onBlur={p.onRename}
        onKeyDown={p.onRename && (e => e.key === 'Enter' && e.currentTarget.blur())}
      />
      {p.children}
      {design && (
        <>
          <IconButton
            icon="copy"
            label={p.full ? 'Dupliquer : dix créations au plus' : `Dupliquer ${p.what}`}
            disabled={p.full}
            onClick={() => void change('decks:duplicate', { id: design.id })}
          />
          <IconButton icon="trash" label={`Supprimer ${p.what}`} onClick={p.onDelete} />
        </>
      )}
    </div>
  );
}
