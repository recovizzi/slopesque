// The round buttons at the bottom right: the zoom (−, the % — a click fits the board —, +), the grid (none →
// invisible, snapping → visible; when the profile has it), and the host's « envoyer ».
import type { ReactNode } from 'react';
import { IconButton, Pressable, Toolbar, type IconName } from '../../../../design';
import { nextGrid } from '../commands';
import { useEditor, useEditorStore } from '../store/context';

const GRID: Record<'off' | 'hidden' | 'visible', { icon: IconName; label: string }> = {
  off: { icon: 'gridOff', label: 'Grille : aucune (Ctrl+’)' },
  hidden: { icon: 'magnet', label: 'Grille invisible, aimantée (Ctrl+’)' },
  visible: { icon: 'grid', label: 'Grille visible (Ctrl+’)' },
};
const STEP = 1.25;

export function CornerBar({ send }: { send: ReactNode }) {
  const store = useEditorStore();
  const zoom = useEditor(s => s.zoom);
  const grid = useEditor(s => s.history.present.view.grid);
  const hasGrid = useEditor(s => s.profile.grid);
  const view = () => store.getState().engine?.view;
  const pct = Math.round(zoom * 100);
  return (
    <div className="draw-corner">
      <Toolbar label="Zoom" tone="glass" size="lg">
        <IconButton icon="zoomOut" label="Dézoomer (−)" tip onClick={() => view()?.zoomBy(1 / STEP)} />
        <Pressable
          className="draw-zoom"
          aria-label={`Zoom ${pct} % : ajuster (Ctrl+0)`}
          data-tip="Ajuster (Ctrl+0)"
          onClick={() => view()?.fit()}
        >
          {pct} %
        </Pressable>
        <IconButton icon="zoomIn" label="Zoomer (+)" tip onClick={() => view()?.zoomBy(STEP)} />
      </Toolbar>
      {hasGrid && (
        <IconButton
          icon={GRID[grid].icon}
          label={GRID[grid].label}
          size="lg"
          shape="round"
          tone="glass"
          tip
          pressed={grid !== 'off'}
          onClick={() => store.getState().apply(nextGrid(store.getState().history.present))}
        />
      )}
      {send}
    </div>
  );
}
