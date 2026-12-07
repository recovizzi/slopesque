// « Aussi sur » (anim/reapply.ts): the chip above the strip after an action done on fewer frames than the selection or
// the whole strip — « Aussi sur : la sélection (8 → 20) · toutes · ✕ » (narrow: « 8 → 20 · toutes · ✕ ») —, each button
// doing the same action on the frames that miss, as one step; the frames it touched are circled for a moment
// (`flash`, drawn by the thumbnails) and their number said (« 13 images »). It stays until the next change.
import { useEffect } from 'react';
import { Button, Glass, IconButton } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { alsoOptions, flashWords, runReapply } from './reapply';
import { rangeText, selectedFrames } from './selection';

const FLASH_MS = 1500;

export function AlsoChip({ narrow }: { narrow: boolean }) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const reapply = useEditor(s => s.reapply);
  const flash = useEditor(s => s.flash);
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => store.getState().set({ flash: null }), FLASH_MS);
    return () => clearTimeout(t);
  }, [flash, store]);
  const o = reapply ? alsoOptions(doc, reapply, { frame, frameKeys }) : null;
  const said = flash ? flashWords(flash.frames.length) : '';
  if (!o || (!o.selection && !o.all))
    return said ? (
      <p className="draw-also-said" role="status">
        {said}
      </p>
    ) : null;
  const range = rangeText(doc, selectedFrames(doc, { frame, frameKeys }));
  return (
    <Glass className="draw-also" role="group" aria-label="Aussi sur">
      {!narrow && <span>Aussi sur :</span>}
      {o.selection && (
        <Button size="xs" tone="glass" variant="ghost" onClick={() => runReapply(store, 'selection')}>
          {narrow ? range : `la sélection (${range})`}
        </Button>
      )}
      {o.all && (
        <Button size="xs" tone="glass" variant="ghost" onClick={() => runReapply(store, 'all')}>
          toutes
        </Button>
      )}
      <IconButton icon="close" label="Fermer" size="sm" onClick={() => store.getState().set({ reapply: null })} />
      {said && <span role="status">{said}</span>}
    </Glass>
  );
}
