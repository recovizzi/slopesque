// ?kit: what opens next to its button — a Floating window, a Popover holding a Menu (above its button; below it, open).
import { useState } from 'react';
import { Button, Floating, IconButton, Menu, MenuItem, Note, Popover } from '../../../design';

export const title = 'Popover, Menu, Floating';
export const order = 90;

function MenuDemo({ side, start = false }: { side: 'top' | 'bottom'; start?: boolean }) {
  const [open, setOpen] = useState(start);
  const close = () => setOpen(false);
  return (
    <Popover
      open={open}
      onClose={close}
      trigger={
        <IconButton
          icon="plus"
          label={side === 'bottom' ? 'Image, GIF, sticker ou emoji' : 'Fichier, sticker, GIF, emoji'}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Menu side={side} label="Ajouter">
        <MenuItem icon="file" onClick={close}>
          Fichier
        </MenuItem>
        <MenuItem icon="sticker" onClick={close}>
          Sticker
        </MenuItem>
        <MenuItem icon="gif" disabled tip="Grisé, avec sa raison dans l'infobulle." onClick={close}>
          GIF
        </MenuItem>
        <MenuItem icon="smile" disabled onClick={close}>
          Emoji
        </MenuItem>
      </Menu>
    </Popover>
  );
}

export default function Overlays() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <div className="kit-row kit-pops">
      <Button variant="ghost" onClick={e => setAnchor(anchor ? null : e.currentTarget)} aria-expanded={!!anchor}>
        Ouvrir une fenêtre flottante
      </Button>
      {anchor && (
        <Floating anchor={anchor} onClose={() => setAnchor(null)} maxW={260} maxH={120} className="kit-floating">
          <Note>Une fenêtre près de son bouton : Échap, un clic dehors ou un redimensionnement la ferment.</Note>
        </Floating>
      )}
      <MenuDemo side="top" />
      <MenuDemo side="bottom" start />
    </div>
  );
}
