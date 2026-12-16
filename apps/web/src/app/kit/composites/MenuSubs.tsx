// ?kit: MenuSub — a setting in a menu: its row shows its value now and opens its submenu in the menu's place (the value
// typed first, the recommended ones below in a list that scrolls), « ‹ » goes back; actions stay plain items. The same
// menu from a button, and held low: its items scroll to their end.
import { useState } from 'react';
import { IconButton, Menu, MenuButton, MenuItem, MenuSub, NumberStepper, ScrollArea } from '../../../design';

export const title = 'MenuSub';

const SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80];

function SizeSub({ size, onSize }: { size: number; onSize: (n: number) => void }) {
  return (
    <MenuSub label="Taille du texte" icon="textTool" value={`${size} pt`}>
      <div className="kit-menu-field">
        <NumberStepper aria-label="Taille du texte, en points" min={4} max={400} value={size} onChange={onSize} />
      </div>
      <ScrollArea className="kit-menu-list">
        {SIZES.map(n => (
          <MenuItem key={n} checked={size === n} onClick={() => onSize(n)}>
            {`${n} pt`}
          </MenuItem>
        ))}
      </ScrollArea>
    </MenuSub>
  );
}

function Items({ size, onSize, close }: { size: number; onSize: (n: number) => void; close: () => void }) {
  return (
    <>
      <MenuItem icon="quote" keys="> " onClick={close}>
        Citation
      </MenuItem>
      <MenuItem icon="separator" keys="---" onClick={close}>
        Séparateur
      </MenuItem>
      <SizeSub size={size} onSize={onSize} />
      <MenuSub label="Interligne" icon="lineHeight" value="1,3">
        <MenuItem checked onClick={close}>
          1,3
        </MenuItem>
        <MenuItem checked={false} onClick={close}>
          1,5
        </MenuItem>
      </MenuSub>
      <MenuItem icon="undo" keys="Ctrl+Z" onClick={close}>
        Annuler
      </MenuItem>
    </>
  );
}

export default function MenuSubs() {
  const [size, setSize] = useState(12);
  return (
    <>
      <div className="kit-row">
        <Menu side="free" label="Plus d’outils">
          <Items size={size} onSize={setSize} close={() => {}} />
        </Menu>
        <div className="kit-menu-low">
          <Menu side="free" label="Plus d’outils, bas">
            <Items size={size} onSize={setSize} close={() => {}} />
          </Menu>
        </div>
      </div>
      <div className="kit-row">
        <MenuButton
          label="Plus d’outils"
          side="right"
          trigger={(open, toggle) => (
            <IconButton
              icon="more"
              label="Plus d’outils"
              tip
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={toggle}
            />
          )}
        >
          {close => <Items size={size} onSize={setSize} close={close} />}
        </MenuButton>
      </div>
    </>
  );
}
