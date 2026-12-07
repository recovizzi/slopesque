// The strip's « ⋯ » (spec draw-app « Animation : la frise », « Frise : portée des actions »), in titled sections
// (MenuSection): « Appliquer à », the scope « Image | Sélection | Toutes » — one choice among three, its accent round
// gliding (a Segmented in the menu; the button's tip says it when it is not « Sélection »: ScopeBadge.tsx) —; then
// the scope's frames (« Images 8 → 20 »: « Ajouter une image », « Dupliquer… », « Durée… » — asking the strip for its
// window, `onDelay` —, « Garder seulement… », « Supprimer… », their labels saying the frames: anim/actions.ts
// `frameEntries`); then « Ordre » (Inverser, Aller-retour, Une image sur deux). It floats above its button, out of the
// strip's glass (in <body>) but in its colours, its content's width (Floating fit hug), its first entry focused; an
// entry closes it as it acts, a scope chosen leaves it open.
import { useState } from 'react';
import { FloatingMenu, IconButton, MenuItem, MenuSection, Segmented } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frameEntries, runFrameAction, type FrameEntry } from './actions';
import { scopeTip } from './ScopeBadge';
import { SCOPES, scopeFrames } from './scope';
import { rangeText } from './selection';

export function StripMenu({ onDelay }: { onDelay: () => void }) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const scope = useEditor(s => s.scope);
  const [at, setAt] = useState<HTMLElement | null>(null);
  const ids = scopeFrames(doc, scope, frame, frameKeys);
  const entries = frameEntries(doc, ids);
  const head = `${ids.length > 1 ? 'Images' : 'Image'} ${rangeText(doc, ids)}`;
  const first = entries.filter(e => e.action === 'add' || e.action === 'duplicate');
  const order = entries.filter(e => e.group === 'order');
  const tail = entries.filter(e => e.action === 'keep' || e.action === 'delete');
  const scopes = SCOPES.map(o => ({ ...o }));
  const act = (f: () => void) => () => {
    setAt(null);
    f();
  };
  const item = (e: FrameEntry) => (
    <MenuItem
      key={e.action}
      icon={e.icon}
      disabled={!!e.reason}
      tip={e.reason ?? undefined}
      onClick={act(() => runFrameAction(store, e.action))}
    >
      {e.label}
    </MenuItem>
  );
  return (
    <>
      <IconButton
        icon="more"
        label="Actions sur les images"
        title={scopeTip(scope)}
        tip
        aria-haspopup="menu"
        aria-expanded={!!at}
        onClick={e => setAt(at ? null : e.currentTarget)}
      />
      {at && (
        <FloatingMenu
          anchor={at}
          onClose={() => setAt(null)}
          label="Actions sur les images"
          place="hug"
          maxW={340}
          maxH={440}
        >
          <MenuSection title="Appliquer à">
            <Segmented
              menu
              tone="glass"
              size="xs"
              options={scopes}
              value={scope}
              onChange={value => store.getState().set({ scope: value })}
            />
          </MenuSection>
          <MenuSection title={head}>
            {first.map(item)}
            <MenuItem icon="clock" onClick={act(onDelay)}>
              Durée…
            </MenuItem>
            {tail.map(item)}
          </MenuSection>
          <MenuSection title="Ordre">{order.map(item)}</MenuSection>
        </FloatingMenu>
      )}
    </>
  );
}
