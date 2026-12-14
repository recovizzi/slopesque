// The round buttons at the bottom right: the zoom (−, the % — a click fits the board —, +), « Animer » (a still
// project, when the profile animates), the grid and its menu (GridButton; when the profile has it), and the host's
// « envoyer »; the zoom only while a rich text is written (`viewOnly`).
import type { ReactNode } from 'react';
import { IconButton, Pressable, Toolbar } from '../../../../design';
import { AnimateButton } from '../anim/AnimateButton';
import { useEditor, useEditorStore } from '../store/context';
import { GridButton } from './GridButton';

const STEP = 1.25;

export function CornerBar({ send, viewOnly = false }: { send: ReactNode; viewOnly?: boolean }) {
  const store = useEditorStore();
  const zoom = useEditor(s => s.zoom);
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
      {!viewOnly && (
        <>
          <AnimateButton />
          {hasGrid && <GridButton />}
          {send}
        </>
      )}
    </div>
  );
}
