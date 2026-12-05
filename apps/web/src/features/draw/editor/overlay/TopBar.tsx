// The top of the overlay: at the left, the host's title (the work's name and its state); at the right, Annuler,
// Rétablir, the theme button (when the host lets the person choose the glass's tone), Aide (when the profile has it) and Fermer — one control height. No « Enregistrer »: the host saves by
// itself (and on Ctrl+S).
import type { ReactNode } from 'react';
import { Glass, IconButton, Toolbar, type GlassTone } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';

/** The theme button's words: the interface it is, and the one a click gives (« Interface sombre — passer à la givrée »). */
const SAYS: Record<GlassTone, string> = {
  dark: 'Interface sombre — passer à la givrée',
  frost: 'Interface givrée — passer à la sombre',
};

export function TopBar({
  title,
  onClose,
  glass,
  onGlassChange,
}: {
  title: ReactNode;
  onClose: () => void;
  glass: GlassTone;
  onGlassChange?: (tone: GlassTone) => void;
}) {
  const store = useEditorStore();
  const canUndo = useEditor(s => s.history.past.length > 0);
  const canRedo = useEditor(s => s.history.future.length > 0);
  const help = useEditor(s => s.profile.help);
  return (
    <>
      {/* M13: in a composition (`level` not empty), the level bar (levels/LevelBar.tsx: breadcrumb and « ✓ Appliquer »,
          `leaveLevel` / `enterLevel`) in the place of the title */}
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
        {onGlassChange && (
          <IconButton
            icon="glassTone"
            label={SAYS[glass]}
            size="lg"
            shape="round"
            tone="glass"
            tip
            onClick={() => onGlassChange(glass === 'dark' ? 'frost' : 'dark')}
          />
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
