// The round grid button (bottom right; spec « Grille, aimantation et repères »): its icon says the grid's setting, a
// click opens the small menu — none, invisible grid (snapping), visible grid; the smart guides on or off — and Ctrl+’
// goes round the three settings (commands.ts). The choice is the document's view: kept with the project.
import { useState } from 'react';
import { setView, type DrawDocument } from '@slopesque/draw';
import { IconButton, Menu, MenuItem, Popover, type IconName } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { frameDoc } from '../store/levels';

type Grid = DrawDocument['view']['grid'];

export const GRID_CHOICES: readonly { grid: Grid; icon: IconName; label: string; tip: string }[] = [
  { grid: 'off', icon: 'gridOff', label: 'Aucune grille', tip: 'Grille : aucune' },
  { grid: 'hidden', icon: 'magnet', label: 'Grille invisible', tip: 'Grille invisible, aimantée' },
  { grid: 'visible', icon: 'grid', label: 'Grille visible', tip: 'Grille visible, aimantée' },
];

export function GridButton() {
  const store = useEditorStore();
  const view = useEditor(s => frameDoc(s).view);
  const [open, setOpen] = useState(false);
  const now = GRID_CHOICES.find(c => c.grid === view.grid) ?? GRID_CHOICES[0];
  const change = (patch: Partial<DrawDocument['view']>) => {
    const s = store.getState();
    s.apply(setView(frameDoc(s), patch));
    setOpen(false);
  };
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <IconButton
          icon={now.icon}
          label={`${now.tip} (Ctrl+’)`}
          size="lg"
          shape="round"
          tone="glass"
          tip
          aria-haspopup="menu"
          aria-expanded={open}
          pressed={view.grid !== 'off'}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Menu label="Grille et repères" tone="glass">
        {GRID_CHOICES.map(c => (
          <MenuItem key={c.grid} icon={c.icon} checked={c.grid === view.grid} onClick={() => change({ grid: c.grid })}>
            {c.label}
          </MenuItem>
        ))}
        <MenuItem checked={view.guides} onClick={() => change({ guides: !view.guides })}>
          Repères intelligents
        </MenuItem>
      </Menu>
    </Popover>
  );
}
