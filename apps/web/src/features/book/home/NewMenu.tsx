// The home's « Nouveau livre ▾ » (openspec add-book-app, « Accueil »): a new book, a `.mph` imported, and in the
// development build the drawn sample book.
import { Button, Icon, MenuButton, MenuItem } from '../../../design';

export interface NewMenuProps {
  onNew: () => void;
  onPick: () => void;
  onSample?: () => void;
}

export function NewMenu({ onNew, onPick, onSample }: NewMenuProps) {
  return (
    <MenuButton
      label="Nouveau livre"
      className="mph-new-menu"
      trigger={(open, toggle) => (
        <Button icon="plus" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          Nouveau livre <Icon name="chevronDown" size={14} />
        </Button>
      )}
    >
      {close => (
        <>
          <MenuItem icon="book" onClick={() => (close(), onNew())}>
            Nouveau livre…
          </MenuItem>
          <MenuItem icon="upload" onClick={() => (close(), onPick())}>
            Importer un projet .mph…
          </MenuItem>
          {onSample && (
            <MenuItem icon="spreads" onClick={() => (close(), onSample())}>
              Livre d’exemple
            </MenuItem>
          )}
        </>
      )}
    </MenuButton>
  );
}
