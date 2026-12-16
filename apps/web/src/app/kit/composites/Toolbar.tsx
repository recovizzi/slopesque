// ?kit: Toolbar, plain and on the glass surface (over a dark sample): ← → (↑ ↓ when vertical) go from one button to the next.
// The text editor's vertical bar (add-richtext-app): toggles pressed (`aria-pressed`, a mark at the caret) and a Menu
// opening at the right of its button, each item with its shortcut (`keys`); held low (`wrap`), its next buttons in a
// next column.
import { useState } from 'react';
import { IconButton, Menu, MenuItem, Popover, Toolbar } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Toolbar';
export const order = 93;

const Zoom = ({ tone, orientation }: { tone?: 'glass'; orientation?: 'vertical' }) => (
  <Toolbar label="Zoom" tone={tone} orientation={orientation}>
    <IconButton icon="zoomOut" label="Dézoomer" tip />
    <IconButton icon="zoomIn" label="Zoomer" tip />
    <IconButton icon="fit" label="Recentrer" tip />
  </Toolbar>
);

function EditorBar({ wrap }: { wrap?: boolean }) {
  const [bold, setBold] = useState(true),
    [italic, setItalic] = useState(false),
    [lists, setLists] = useState(true);
  return (
    <Toolbar label="Mise en forme" orientation="vertical" wrap={wrap}>
      <IconButton icon="bold" label="Gras · Ctrl+B" size="sm" tip pressed={bold} onClick={() => setBold(!bold)} />
      <IconButton
        icon="italic"
        label="Italique · Ctrl+I"
        size="sm"
        tip
        pressed={italic}
        onClick={() => setItalic(!italic)}
      />
      <Popover
        open={lists}
        onClose={() => setLists(false)}
        trigger={
          <IconButton
            icon="listBullet"
            label="Listes"
            size="sm"
            tip
            aria-haspopup="menu"
            aria-expanded={lists}
            onClick={() => setLists(!lists)}
          />
        }
      >
        <Menu side="right" label="Listes">
          <MenuItem icon="listBullet" keys="- " onClick={() => setLists(false)}>
            Liste à puces
          </MenuItem>
          <MenuItem icon="listOrdered" keys="1. " onClick={() => setLists(false)}>
            Liste numérotée
          </MenuItem>
          <MenuItem icon="checklist" keys="[] " onClick={() => setLists(false)}>
            Cases à cocher
          </MenuItem>
        </Menu>
      </Popover>
      <IconButton icon="undo" label="Annuler · Ctrl+Z" size="sm" tip />
      <IconButton icon="redo" label="Rétablir · Ctrl+Maj+Z" size="sm" tip disabled />
    </Toolbar>
  );
}

export default function Toolbars() {
  return (
    <div className="kit-row">
      <KitItem label="plain">
        <Zoom />
      </KitItem>
      <KitItem label="vertical">
        <Zoom orientation="vertical" />
      </KitItem>
      <div className="kit-dark">
        <KitItem label="glass">
          <Zoom tone="glass" />
        </KitItem>
      </div>
      <KitItem label="vertical, bascules (Gras enfoncé), menu à droite avec raccourcis">
        <EditorBar />
      </KitItem>
      <KitItem label="vertical, tenue bas (wrap) : la suite dans une deuxième colonne">
        <div className="kit-toolbar-low">
          <EditorBar wrap />
        </div>
      </KitItem>
    </div>
  );
}
