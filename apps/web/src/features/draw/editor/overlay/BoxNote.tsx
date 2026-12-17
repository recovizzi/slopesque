// What the editor says under a box on the canvas — a text box's fitting, a rich text's (« Taille réduite à 82 % pour
// tenir. », « Accepter la taille réduite ») —: laid under the box as the view shows it (turned: under its corners),
// centred on it, as wide as the box but never narrower than a readable line nor wider than the view, kept inside the
// view (above the box when there is no room under it, over it when there is none either), its tip pointing at the
// box. `FitNote` is what it says of a fitting: the scale and the button that makes the fitted size the text's own,
// the host's alert (a size too small: said even once the size is accepted); `TextBoxNote` says it of the one text
// box chosen whose text is reduced (the model's keepFittedSize, to the half point, one step). The view followed
// (`useView`): the engine's, the same object while it holds still.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from 'react';
import { keepFittedSize, layerCorners, layoutText, type Pt } from '@slopesque/draw';
import { Button, cssVars, Note } from '../../../../design';
import type { DrawEngine, ViewState } from '../engine/types';
import { currentMeasure } from '../fonts/measure';
import { useEditor, useEditorStore, useFrameDoc } from '../store/context';
import { frameDoc } from '../store/levels';

const NO_VIEW: ViewState = { zoom: 1, x: 0, y: 0 };
const lastViews = new WeakMap<DrawEngine, ViewState>();

/** The engine's view, the same object while it holds still (a snapshot React can compare). */
function viewOf(engine: DrawEngine): ViewState {
  const now = engine.view.get();
  const last = lastViews.get(engine);
  if (last && last.zoom === now.zoom && last.x === now.x && last.y === now.y) return last;
  lastViews.set(engine, now);
  return now;
}

/** The view as the engine has it, followed. */
export function useView(): ViewState {
  const engine = useEditor(s => s.engine);
  const subscribe = useCallback((changed: () => void) => engine?.on({ view: changed }) ?? (() => {}), [engine]);
  return useSyncExternalStore(subscribe, () => (engine ? viewOf(engine) : NO_VIEW));
}

/** The narrowest a note gets (px): a readable line; the room kept from the view's edges and the box. */
const NOTE_MIN = 240;
const MARGIN = 8;
const GAP = 8;
/** The tip's room from the note's corners (px). */
const TIP = 14;

interface Room {
  w: number;
  h: number;
  note: number;
}

/** Where the note goes and where its tip points (`tip`: from its left edge; `side`: the box under it, over it, or the
 *  note over the box, no tip). */
export interface NotePlace {
  left: number;
  top: number;
  width: number;
  tip: number;
  side: 'below' | 'above' | 'over';
}

/** Where the note goes in a view of `room`, for a box whose screen corners are `pts`. */
export function notePlace(pts: readonly Pt[], room: Room): NotePlace {
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const box = { x: Math.min(...xs), y: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) };
  const width = Math.max(0, Math.min(Math.max(box.r - box.x, NOTE_MIN), room.w - 2 * MARGIN));
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
  const left = clamp((box.x + box.r) / 2 - width / 2, MARGIN, room.w - width - MARGIN);
  const under = box.b + GAP;
  const over = box.y - GAP - room.note;
  const side = under + room.note + MARGIN <= room.h ? 'below' : over >= MARGIN ? 'above' : 'over';
  const top = side === 'below' ? under : side === 'above' ? over : clamp(under, MARGIN, room.h - room.note - MARGIN);
  const tip = clamp((box.x + box.r) / 2 - left, TIP, width - TIP);
  return { left, top, width, tip, side };
}

/** The note under the box of document `corners` (`slot`: its container, for a host's portal). */
export function BoxNote({
  corners,
  slot,
  children,
}: {
  corners: readonly Pt[];
  slot?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  const view = useView();
  const el = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Room | null>(null);
  useEffect(() => {
    const note = el.current;
    const parent = note?.parentElement;
    if (!note || !parent) return;
    const seen = new ResizeObserver(() =>
      setRoom({ w: parent.clientWidth, h: parent.clientHeight, note: note.offsetHeight }),
    );
    seen.observe(parent);
    seen.observe(note);
    return () => seen.disconnect();
  }, []);
  const pts = corners.map(p => ({ x: view.x + p.x * view.zoom, y: view.y + p.y * view.zoom }));
  const at = room ? notePlace(pts, room) : null;
  return (
    <div
      ref={el}
      className="draw-box-note"
      data-side={at?.side}
      style={
        at ? cssVars({ tip: `${at.tip}px` }, { left: at.left, top: at.top, width: at.width }) : { visibility: 'hidden' }
      }
    >
      <div ref={slot} className="draw-box-note-body">
        {children}
      </div>
    </div>
  );
}

/** What a fitting says: the scale the text is drawn at and « Accepter la taille réduite », which makes that size the
 *  text's own (a text that holds: neither), and the host's alert (a size too small), which accepting does not take
 *  away. */
export function FitNote({ scale, alert = null, onApply }: { scale: number; alert?: string | null; onApply(): void }) {
  const reduced = scale < 1;
  return (
    <Note as="div" tone={alert ? 'alert' : 'note'} className="draw-fit-note">
      <span>
        {reduced && `Taille réduite à ${Math.round(scale * 100)} % pour tenir.`}
        {reduced && alert && ' '}
        {alert}
      </span>
      {reduced && (
        <Button size="xs" variant="ghost" onClick={onApply}>
          Accepter la taille réduite
        </Button>
      )}
    </Note>
  );
}

/** The fitting of the one text box chosen, when its text is reduced. */
export function TextBoxNote() {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const one = useEditor(s => (s.selection.length === 1 ? s.selection[0] : null));
  const l = one ? doc.layers.find(x => x.id === one) : undefined;
  if (l?.kind !== 'text' || !l.box || l.locked || l.hidden) return null;
  const measure = currentMeasure();
  const { scale } = layoutText(l, measure);
  if (scale >= 1) return null;
  const apply = () => {
    const s = store.getState();
    s.apply(keepFittedSize(frameDoc(s), [l.id], { pxPerPt: s.profile.text.pxPerPt, measure }), { select: [l.id] });
  };
  return (
    <BoxNote corners={layerCorners(l, measure) ?? []}>
      <FitNote scale={scale} onApply={apply} />
    </BoxNote>
  );
}
