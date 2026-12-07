// The strip's thumbnails (spec draw-app « Animation : la frise »; animation.md § 2.2) in OUR horizontal ScrollArea:
// one cell per frame (its thumbnail, its number, its delay), the selection tinted under a bracket whose two keys are
// dragged by their ends (or moved by ← / → once focused), the playhead on the current frame. A press chooses a frame
// (Maj: the span from the current one to it) and dragging scrubs (the playhead follows; with Maj the span's end); the
// wheel goes frame by frame; the current frame is kept in view. The keyboard (spec « Frise : au clavier »): the current
// frame's cell is the strip's stop of Tab (a ring of accent once focused), ← / → go one frame back or forward, Début /
// Fin to the ends, the focus following; Maj + ← / → move the selection's end; the editor's arrows (moving the layers)
// stand aside meanwhile.
import { framesOf, type Frame, type Id } from '@slopesque/draw';
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Pressable, ScrollArea, cls, cssVars } from '../../../../design';
import { reducedMotion } from '../../../../lib/motion';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { pickFrame, runFrameCommand } from './actions';
import { moveKey, selectedFrames } from './selection';
import { useFrameThumb } from './useFrameThumb';

/** A wheel's travel (px) for one frame. */
const WHEEL_STEP = 40;

function Cell({
  frame,
  n,
  on,
  current,
  flash,
}: {
  frame: Frame;
  n: number;
  on: boolean;
  current: boolean;
  flash: boolean;
}) {
  const store = useEditorStore();
  const thumb = useFrameThumb(frame.id);
  return (
    <Pressable
      className={cls('draw-frame', on && 'is-on', current && 'is-current', flash && 'is-flash')}
      data-frame={frame.id}
      aria-label={`Image ${n}, ${frame.ms} ms`}
      aria-current={current || undefined}
      tabIndex={current ? 0 : -1}
      // a press is handled by the row (it scrubs); the keyboard's Entrée or Espace comes here
      onClick={e => e.detail === 0 && pickFrame(store, frame.id, e.shiftKey)}
    >
      {thumb ? <img src={thumb} alt="" draggable={false} /> : <span className="draw-frame-blank" />}
      <span className="draw-frame-n">{n}</span>
      <span className="draw-frame-ms">{frame.ms}</span>
    </Pressable>
  );
}

/** The frame cell under a screen x (the nearest one at the ends). */
function frameAt(row: HTMLElement, x: number): Id | null {
  const cells = [...row.querySelectorAll<HTMLElement>('[data-frame]')];
  const hit = cells.find(c => c.getBoundingClientRect().right >= x) ?? cells.at(-1);
  return hit?.dataset.frame ?? null;
}

type Drag = { kind: 'scrub'; shift: boolean } | { kind: 'key'; which: 'a' | 'b' };

export function StripFrames() {
  const store = useEditorStore();
  const doc = useDoc();
  const frame = useEditor(s => s.frame);
  const keys = useEditor(s => s.frameKeys);
  const playing = useEditor(s => s.playing);
  const flash = useEditor(s => s.flash);
  const view = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frames = framesOf(doc);
  const sel = selectedFrames(doc, { frame, frameKeys: keys });
  const set = new Set(sel);
  const flashed = new Set(flash?.frames);
  const from = frames.findIndex(f => f.id === sel[0]);
  const to = frames.findIndex(f => f.id === sel.at(-1));
  const at = frames.findIndex(f => f.id === frame);
  // the bracket's left end is the key that comes first (the keys may have crossed)
  const ka = keys ? frames.findIndex(f => f.id === keys.a) : -1;
  const kb = keys ? frames.findIndex(f => f.id === keys.b) : -1;
  const [left, right]: ['a' | 'b', 'a' | 'b'] = ka <= kb ? ['a', 'b'] : ['b', 'a'];

  // the wheel: frame by frame (never the page, never the canvas' zoom)
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    let travel = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      travel += Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode !== 0) travel = Math.sign(travel) * WHEEL_STEP;
      while (Math.abs(travel) >= WHEEL_STEP) {
        runFrameCommand(store, travel > 0 ? 'next' : 'prev');
        travel -= Math.sign(travel) * WHEEL_STEP;
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [store]);

  // the current frame in view (at once while playing, or when motion is reduced)
  useEffect(() => {
    const cell = frame ? row.current?.querySelector(`[data-frame="${frame}"]`) : null;
    const still = playing || reducedMotion();
    cell?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [frame, playing]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target instanceof Element ? e.target : null;
    const key = target?.closest<HTMLElement>('[data-key]')?.dataset.key;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (key === 'a' || key === 'b') {
      drag.current = { kind: 'key', which: key };
      return;
    }
    const id = target?.closest<HTMLElement>('[data-frame]')?.dataset.frame ?? frameAt(e.currentTarget, e.clientX);
    if (!id) return;
    pickFrame(store, id, e.shiftKey);
    drag.current = { kind: 'scrub', shift: e.shiftKey };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const id = d && frameAt(e.currentTarget, e.clientX);
    if (!d || !id) return;
    const s = store.getState();
    if (d.kind === 'key') {
      if (s.frameKeys) s.set({ frameKeys: moveKey(s.frameKeys, d.which, id) });
    } else if (id !== (d.shift ? s.frameKeys?.b : s.frame)) pickFrame(store, id, d.shift);
  };
  const up = () => void (drag.current = null);

  /** ← / → on a frame: one frame back or forward (Maj: the selection's end), Début / Fin: the ends, the focus on the
   *  current frame. */
  const frameStep = (e: KeyboardEvent<HTMLDivElement>) => {
    const s = store.getState();
    const on = e.target instanceof Element && e.target.closest('[data-frame]');
    if (e.defaultPrevented || !on || !s.frame || e.altKey || e.ctrlKey || e.metaKey) return;
    const at = frames.findIndex(f => f.id === s.frame);
    const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const to = dir ? at + dir : e.key === 'Home' ? 0 : e.key === 'End' ? frames.length - 1 : null;
    if (to === null) return;
    e.preventDefault(); // the editor's arrows (moving the layers) and its Début / Fin stand aside
    const clamp = (i: number) => frames[Math.min(frames.length - 1, Math.max(0, i))];
    if (e.shiftKey && dir && s.frameKeys) {
      const end = clamp(frames.findIndex(f => f.id === s.frameKeys?.b) + dir);
      if (end) s.set({ frameKeys: moveKey(s.frameKeys, 'b', end.id) });
      return;
    }
    const next = clamp(to);
    if (!next) return;
    pickFrame(store, next.id);
    row.current?.querySelector<HTMLElement>(`[data-frame="${next.id}"]`)?.focus({ preventScroll: true });
  };

  /** ← / → on a key: it moves one frame. */
  const keyStep = (which: 'a' | 'b') => (e: KeyboardEvent<HTMLButtonElement>) => {
    const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const s = store.getState();
    if (!dir || !s.frameKeys) return;
    e.preventDefault(); // the editor's arrows (moving the layers) stand aside
    const i = frames.findIndex(f => f.id === s.frameKeys?.[which]);
    const next = frames[Math.min(frames.length - 1, Math.max(0, i + dir))];
    if (next) s.set({ frameKeys: moveKey(s.frameKeys, which, next.id) });
  };

  return (
    <ScrollArea
      orientation="horizontal"
      className="draw-frames"
      viewClassName="draw-frames-view"
      ref={view}
      measureOn={frames.length}
    >
      <div
        ref={row}
        className="draw-frames-row"
        style={cssVars({ from, to, at })}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={frameStep}
      >
        {frames.map((f, i) => (
          <Cell key={f.id} frame={f} n={i + 1} on={set.has(f.id)} current={f.id === frame} flash={flashed.has(f.id)} />
        ))}
        {from >= 0 && (
          <span className={cls('draw-bracket', from === to && 'is-one')}>
            <Pressable
              className="draw-key"
              data-key={left}
              aria-label="Début de la sélection"
              onKeyDown={keyStep(left)}
            />
            <Pressable
              className="draw-key"
              data-key={right}
              aria-label="Fin de la sélection"
              onKeyDown={keyStep(right)}
            />
          </span>
        )}
        {at >= 0 && <span className="draw-playhead" aria-hidden="true" />}
      </div>
    </ScrollArea>
  );
}
