// ?kit: MenuButton, a button that opens a menu next to it (below: `side="bottom"`, the default; at its right).
import { Button, IconButton, MenuButton, MenuItem } from '../../../design';

export const title = 'MenuButton';

export default function MenuButtons() {
  return (
    <div className="kit-row">
      <MenuButton
        label="Trier"
        trigger={(open, toggle) => (
          <Button variant="ghost" size="sm" icon="sort" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
            Trier
          </Button>
        )}
      >
        {close => (
          <>
            <MenuItem checked onClick={close}>
              Les plus récents
            </MenuItem>
            <MenuItem onClick={close}>Par nom</MenuItem>
          </>
        )}
      </MenuButton>
      <MenuButton
        label="Bloc"
        side="right"
        trigger={(open, toggle) => (
          <IconButton
            icon="listBullet"
            label="Bloc"
            size="sm"
            tip
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={toggle}
          />
        )}
      >
        {close => (
          <MenuItem icon="listBullet" onClick={close}>
            Liste à puces
          </MenuItem>
        )}
      </MenuButton>
    </div>
  );
}
