// The strip's « ⋯ » (spec draw-app « Animation : la frise »): what acts on the selection, its labels saying it
// (« Supprimer les images 8 → 20 »; anim/actions.ts `frameEntries`), « Durée… » opening its window. It floats above
// its button, out of the strip's glass (in <body>), its first entry focused; an entry closes it as it acts.
import { useEffect, useRef, useState } from 'react';
import { Floating, IconButton, Menu, MenuItem } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { frameEntries, runFrameAction } from './actions';
import { DelayWindow } from './DelayWindow';
import { rangeText, selectedFrames } from './selection';

export function StripMenu() {
  const store = useEditorStore();
  const doc = useDoc();
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const [at, setAt] = useState<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [delay, setDelay] = useState(false);
  const ids = selectedFrames(doc, { frame, frameKeys });
  const entries = frameEntries(doc, ids);
  const head = `${ids.length > 1 ? 'Images' : 'Image'} ${rangeText(doc, ids)}`;
  useEffect(() => {
    if (at) box.current?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [at]);
  const act = (f: () => void) => () => {
    setAt(null);
    f();
  };
  const byAction = (a: string) => entries.filter(e => e.action === a);
  const item = (e: (typeof entries)[number]) => (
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
            <p className="draw-strip-menu-head">{head}</p>
            {[...byAction('add'), ...byAction('duplicate')].map(item)}
            <MenuItem icon="clock" onClick={act(() => setDelay(true))}>
              Durée…
            </MenuItem>
            {entries.filter(e => e.action !== 'add' && e.action !== 'duplicate').map(item)}
          </Menu>
        </Floating>
      )}
      {delay && <DelayWindow onClose={() => setDelay(false)} />}
    </>
  );
}
