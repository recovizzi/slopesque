// The round « Animer » of a still project (bottom right, with the zoom and the grid; animation.md § 2.5): the frame
// strip comes, with an empty animated layer to draw in frame by frame (anim/animate.ts). Only when the profile
// animates.
import { IconButton } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { animate } from './animate';
import { levelDoc } from '../store/levels';

export function AnimateButton() {
  const store = useEditorStore();
  const shown = useEditor(s => s.profile.animation !== null && levelDoc(s).timeline === null);
  if (!shown) return null;
  return (
    <IconButton icon="film" label="Animer" size="lg" shape="round" tone="glass" tip onClick={() => animate(store)} />
  );
}
