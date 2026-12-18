// ?kit: what opens next to its button — a Floating window (on its own surface), a Popover holding a Menu (above its
// button; below it, open; a choice of a set, ticked: a sort) — and a FloatingMenu against a link of a text
// (RichText's onLink: the chat's links).
import { useState } from 'react';
import { Button, Floating, FloatingMenu, IconButton, Menu, MenuItem, Note, Popover, RichText } from '../../../design';

export const title = 'Popover, Menu, Floating, FloatingMenu';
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

const SORTS = ['Plus récents d’abord', 'Plus anciens d’abord', 'GIF d’abord'];
function SortDemo() {
  const [open, setOpen] = useState(true),
    [sort, setSort] = useState(SORTS[0]!);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <Button variant="ghost" size="sm" icon="sort" aria-haspopup="menu" onClick={() => setOpen(!open)}>
          Trier
        </Button>
      }
    >
      <Menu side="bottom" label="Trier">
        {SORTS.map(s => (
          <MenuItem key={s} checked={s === sort} onClick={() => setSort(s)}>
            {s}
          </MenuItem>
        ))}
      </Menu>
    </Popover>
  );
}

function LinkMenuDemo() {
  const [at, setAt] = useState<HTMLAnchorElement | null>(null);
  const close = () => setAt(null);
  return (
    <p className="msg">
      <RichText text="Un lien : fr.wikipedia.org/wiki/Tarot" onLink={(_, link) => setAt(link)} />
      {at && (
        <FloatingMenu anchor={at} onClose={close} label="Ouvrir le lien">
          <MenuItem icon="globe" onClick={close}>
            Ouvrir dans le navigateur intégré
          </MenuItem>
          <MenuItem icon="external" onClick={close}>
            Ouvrir dans un nouvel onglet
          </MenuItem>
        </FloatingMenu>
      )}
    </p>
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
        <Floating
          anchor={anchor}
          onClose={() => setAnchor(null)}
          maxW={260}
          maxH={120}
          surface
          className="kit-floating"
        >
          <Note>Une fenêtre près de son bouton : Échap, un clic dehors ou un redimensionnement la ferment.</Note>
        </Floating>
      )}
      <MenuDemo side="top" />
      <MenuDemo side="bottom" start />
      <SortDemo />
      <LinkMenuDemo />
    </div>
  );
}
