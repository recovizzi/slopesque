// The top of the overlay: at the left, the host's title (the work's name and its state); at the right, Annuler,
// Rétablir, Enregistrer (when the host saves), Aide (when the profile has it) and Fermer — one control height.
import type { ReactNode } from 'react';
import { Button, Glass, IconButton, Toolbar } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';

export function TopBar({
  title,
  onSave,
  onClose,
  narrow,
}: {
  title: ReactNode;
  onSave: (() => void) | undefined;
  onClose: () => void;
  narrow: boolean;
}) {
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
        {onSave && (
          <Button tone="glass" icon="check" onClick={onSave}>
            {narrow ? 'Enreg.' : 'Enregistrer'}
          </Button>
        )}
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
