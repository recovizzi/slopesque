// The top of the overlay: at the left, the host's title (the work's name and its state; in a composition the level bar,
// levels/LevelBar.tsx, the title kept only for an urgent word, under it) — or its title menu, a control shown bare and
// kept when narrow —; at the right, Annuler,
// Rétablir, the theme button (when the host lets the person choose the glass's tone), Aide (when the profile has it) and
// Fermer (when the host has it) — one control height. No « Enregistrer »: the host saves by itself (and on Ctrl+S).
// While the host gives its history (the rich text's, being written), Annuler and Rétablir are its (history.ts).
import type { ReactNode } from 'react';
import { cls, Glass, IconButton, Toolbar, type GlassTone } from '../../../../design';
import { LevelBar } from '../levels/LevelBar';
import { useEditor, useEditorStore } from '../store/context';
import { canRedo, canUndo, redoNow, undoNow } from '../history';

/** The theme button's words: the interface it is, and the one a click gives (« Interface sombre — passer à la givrée »). */
const SAYS: Record<GlassTone, string> = {
  dark: 'Interface sombre — passer à la givrée',
  frost: 'Interface givrée — passer à la sombre',
};

export function TopBar({
  title,
  titleMenu,
  onClose,
  glass,
  onGlassChange,
  narrow,
}: {
  title: ReactNode;
  titleMenu?: ReactNode;
  narrow: boolean;
  onClose?: () => void;
  glass: GlassTone;
  onGlassChange?: (tone: GlassTone) => void;
}) {
  const store = useEditorStore();
  const undoes = useEditor(canUndo);
  const redoes = useEditor(canRedo);
  const help = useEditor(s => s.profile.help);
  const inLevel = useEditor(s => s.level.length > 0 || s.writingRich !== null);
  return (
    <>
      <LevelBar narrow={narrow} />
      {titleMenu != null ? (
        <div className={cls('draw-title', 'is-menu', inLevel && 'is-under')}>{titleMenu}</div>
      ) : (
        title != null && <Glass className={cls('draw-title', inLevel && 'is-under')}>{title}</Glass>
      )}
      <div className="draw-top">
        <Toolbar label="Historique" tone="glass" size="lg">
          <IconButton icon="undo" label="Annuler (Ctrl+Z)" tip disabled={!undoes} onClick={() => undoNow(store)} />
          <IconButton icon="redo" label="Rétablir (Ctrl+Maj+Z)" tip disabled={!redoes} onClick={() => redoNow(store)} />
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
        {onClose && (
          <IconButton icon="close" label="Fermer" size="lg" shape="round" tone="glass" tip onClick={onClose} />
        )}
      </div>
    </>
  );
}
