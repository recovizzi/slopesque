// The ◆ of an evolving layer's steps on its span bar (spec « Évolution : le bandeau et les étapes »; design.md § 11):
// one at each step's frame, a full line between the first and the last. A click goes to the step; a click on the step
// the playhead is on opens its options (the passage's ease, sense and turns, and « Supprimer l'évolution (garder cet
// état) »); dragging moves it between its neighbours, its state with it (`moveStep`, one step for the drag), as ← / →
// do frame by frame once it is focused. Not with a profile without evolutions.
import { stepIndices, type Layer } from '@slopesque/draw';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { cssVars, Floating, Menu, MenuItem, MenuSection, Pressable } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frameIndexOf } from '../store/levels';
import { stepWord } from './model';
import { PassageItems } from './PassageMenu';
import { dragStep, goToStep, stopEvolution } from './start';

interface Held {
  k: number;
  /** Its frame index when the drag began. */
  from: number;
  moved: boolean;
}

export function StepMarks({ layer, bar, n }: { layer: Layer; bar: RefObject<HTMLElement | null>; n: number }) {
  const store = useEditorStore();
  const view = useLevelDoc();
  const index = useEditor(frameIndexOf);
  const evolves = useEditor(s => !!s.profile.animation?.evolution);
  const held = useRef<Held | null>(null);
  const dragged = useRef(false);
  const [menu, setMenu] = useState<{ k: number; at: HTMLElement } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (menu) box.current?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [menu]);
  const at = stepIndices(view, layer);
  const keys = layer.motion?.keys;
  if (!evolves || !keys || at.length < 2 || at.some(i => i < 0)) return null;
  const pos = (i: number) => (n > 1 ? i / (n - 1) : 0);
  const indexAt = (x: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || n < 2) return 0;
    return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * (n - 1));
  };
  const release = () => {
    dragged.current = !!held.current?.moved;
    if (held.current?.moved) store.getState().endGesture();
    held.current = null;
  };
  const last = keys.length - 1;
  const passage = menu ? Math.min(menu.k, last - 1) : 0;
  return (
    <>
      <span className="draw-steps-line" style={cssVars({ from: pos(at[0]), to: pos(at[last]) })} />
      {at.map((i, k) => (
        <Pressable
          key={k}
          className="draw-step-mark"
          style={cssVars({ at: pos(i) })}
          aria-label={`Étape ${stepWord(k, keys.length)} : image ${i + 1}`}
          aria-pressed={i === index}
          aria-haspopup="menu"
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            held.current = { k, from: i, moved: false };
          }}
          onPointerMove={e => {
            const h = held.current;
            if (h?.k !== k) return;
            const to = indexAt(e.clientX);
            if (!h.moved && to === h.from) return;
            h.moved = true;
            dragStep(store, layer.id, k, to, true);
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onClick={e => {
            if (dragged.current) return void (dragged.current = false);
            if (i === index) setMenu(menu ? null : { k, at: e.currentTarget });
            else goToStep(store, layer.id, k);
          }}
          onKeyDown={e => {
            const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
            if (!dir) return;
            e.preventDefault();
            e.stopPropagation();
            dragStep(store, layer.id, k, i + dir, false);
          }}
        />
      ))}
      {menu && keys[passage] && (
        <Floating
          ref={box}
          anchor={menu.at}
          onClose={() => setMenu(null)}
          portal
          fit
          hug
          maxW={300}
          maxH={420}
          className="floating-menu"
          onKeyDown={e => {
            if (e.key === 'Escape') menu.at.focus(); // before the Floating closes it
          }}
        >
          <Menu label={`Étape ${stepWord(menu.k, keys.length)}`} side="free">
            <PassageItems layer={layer.id} k={passage} passage={keys[passage]} onDone={() => setMenu(null)} />
            <MenuSection title="Évolution">
              <MenuItem
                icon="close"
                onClick={() => {
                  setMenu(null);
                  stopEvolution(store, layer.id);
                }}
              >
                Supprimer l’évolution (garder cet état)
              </MenuItem>
            </MenuSection>
          </Menu>
        </Floating>
      )}
    </>
  );
}
