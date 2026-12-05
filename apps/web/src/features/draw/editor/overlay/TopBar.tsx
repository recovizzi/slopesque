// The top of the overlay: at the left, the host's title (the work's name and its state); at the right, Annuler,
// Rétablir, Aide (when the profile has it) and Fermer — one control height. No « Enregistrer »: the host saves by
// itself (and on Ctrl+S).
import type { ReactNode } from 'react';
import { Glass, IconButton, Toolbar } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';

export function TopBar({ title, onClose }: { title: ReactNode; onClose: () => void }) {
  const store = useEditorStore();
  const canUndo = useEditor(s => s.history.past.length > 0);
  const canRedo = useEditor(s => s.history.future.length > 0);
  const help = useEditor(s => s.profile.help);
  return (
    <>
      {title != null && <Glass className="draw-title">{title}</Glass>}
      <div className="draw-top">
        <Toolbar label="Historique" tone="glass" size="lg">
          <IconButton
            icon="undo"
            label="Annuler (Ctrl+Z)"
            tip
            disabled={!canUndo}
            onClick={() => store.getState().undo()}
          />
          <IconButton
            icon="redo"
            label="Rétablir (Ctrl+Maj+Z)"
            tip
            disabled={!canRedo}
            onClick={() => store.getState().redo()}
          />
        </Toolbar>
        {help && (
          <IconButton
            icon="info"
            label="Aide (?)"
            size="lg"
            shape="round"
            tone="glass"
            tip
            onClick={() => store.getState().set({ help: true })}
          />
        )}
        <IconButton icon="close" label="Fermer" size="lg" shape="round" tone="glass" tip onClick={onClose} />
      </div>
    </>
  );
}
