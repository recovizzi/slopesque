// The strip's « ⋯ » (spec draw-app « Animation : la frise »): what acts on the scope's frames, its labels saying it
// (« Supprimer les images 8 → 20 »; anim/actions.ts `frameEntries`) — « Ajouter une image », « Dupliquer… », « Durée… »
// (asking the strip for its window, `onDelay`), the titled « Ordre » group (Inverser, Aller-retour, Une image sur
// deux), « Garder seulement… », « Supprimer… ». Where the strip has no room for its scope's control (narrow, or
// folded) the menu opens with it: « Appliquer à : Image | Sélection | Toutes ». It floats above its button, out of the strip's glass (in <body>) but in its colours (Floating), its
// first entry focused; an entry closes it as it acts.
import { useEffect, useRef, useState } from 'react';
import { Floating, IconButton, Menu, MenuItem } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { frameEntries, runFrameAction, type FrameEntry } from './actions';
import { MenuChoice } from './MenuChoice';
import { SCOPES, scopeFrames } from './scope';
import { rangeText } from './selection';

export function StripMenu({ onDelay, withScope }: { onDelay: () => void; withScope: boolean }) {
  const store = useEditorStore();
  const doc = useDoc();
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const scope = useEditor(s => s.scope);
  const [at, setAt] = useState<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const ids = scopeFrames(doc, scope, frame, frameKeys);
  const entries = frameEntries(doc, ids);
  const head = `${ids.length > 1 ? 'Images' : 'Image'} ${rangeText(doc, ids)}`;
  const first = entries.filter(e => e.action === 'add' || e.action === 'duplicate');
  const order = entries.filter(e => e.group === 'order');
  const tail = entries.filter(e => e.action === 'keep' || e.action === 'delete');
  useEffect(() => {
    if (at) box.current?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [at]);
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
        label="Actions sur la sélection"
        tip
        aria-haspopup="menu"
        aria-expanded={!!at}
        onClick={e => setAt(at ? null : e.currentTarget)}
      />
      {at && (
        <Floating
          ref={box}
          anchor={at}
          onClose={() => setAt(null)}
          portal
          fit
          maxW={340}
          maxH={440}
          className="floating-menu"
          onKeyDown={e => {
            if (e.key === 'Escape') at.focus(); // before the Floating closes it
          }}
        >
          <Menu label="Actions sur la sélection" side="free">
            {withScope && (
              <MenuChoice
                label="Appliquer à"
                options={SCOPES}
                value={scope}
                onChange={value => store.getState().set({ scope: value })}
              />
            )}
            <p className="draw-strip-menu-head">{head}</p>
            {first.map(item)}
            <MenuItem icon="clock" onClick={act(onDelay)}>
              Durée…
            </MenuItem>
            <p className="draw-strip-menu-head">Ordre</p>
            {order.map(item)}
            {tail.map(item)}
          </Menu>
        </Floating>
      )}
    </>
  );
}
