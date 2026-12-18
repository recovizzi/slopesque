// The interaction, an explicit state machine (spec § 4.5, T-040): arrival, idle, pressed (not yet a drag: under the
// threshold it is a click), drag (a page), release (its spring), peel (a corner under the mouse), rotate (the closed
// book), return to face, pinch (zoom), pan (zoomed). Pure: the engine feeds it pointer events (screen pixels) with
// what lies under the pointer, and the view's state; it answers with a new state and the effects to apply.
// Pointer Events only (T-041); a press that moves less than 6 px (mouse) or 10 px (touch, pen) is a click (T-044);
// two clicks within `doubleMs` toggle the zoom, so a single click waits that long before it turns a page.

export type PointerKind = 'mouse' | 'touch' | 'pen';

/** What is under the pointer: a page of the open book (the leaf frame's point, the corner under it, the half of the
 *  view the pointer is in, whether a hand can take the page there: its outer half), the closed book (near its free
 *  edge or not), or nothing. */
export type Hit =
  | {
      zone: 'page';
      side: 'left' | 'right';
      x: number;
      y: number;
      corner: 'top' | 'bottom' | null;
      half: 'left' | 'right';
      grab: boolean;
    }
  | { zone: 'closed'; edge: boolean }
  | { zone: 'none' };

export interface View {
  /** The book closed (on either cover). */
  closed: boolean;
  /** The closed book turned away from its face. */
  turnedAway: boolean;
  zoomed: boolean;
  /** Pages are moving (a drag cannot start). */
  busy: boolean;
  /** One page at a time: a click turns by the half of the view, not by the page. */
  portrait: boolean;
}

export type InputEvent =
  | { type: 'down'; id: number; pointer: PointerKind; x: number; y: number; t: number; hit: Hit }
  | { type: 'move'; id: number; x: number; y: number; t: number; hit: Hit; buttons: boolean }
  | { type: 'up'; id: number; x: number; y: number; t: number }
  | { type: 'cancel'; id: number }
  | { type: 'leave' }
  | { type: 'wheel'; x: number; y: number; deltaY: number }
  | { type: 'key'; key: 'next' | 'prev' | 'zoomIn' | 'zoomOut' }
  | { type: 'tick'; t: number }
  | { type: 'arrived' }
  | { type: 'settled' }
  | { type: 'faced' };

export type Effect =
  | { type: 'turn'; dir: 1 | -1 }
  | { type: 'open' }
  | { type: 'dragStart'; x: number; y: number; hit: Hit & { zone: 'page' | 'closed' } }
  | { type: 'dragMove'; x: number; y: number }
  | { type: 'dragEnd'; vx: number; vy: number }
  | { type: 'dragCancel' }
  | { type: 'peel'; side: 'left' | 'right'; corner: 'top' | 'bottom' }
  | { type: 'unpeel' }
  | { type: 'rotateBy'; dx: number; dy: number }
  | { type: 'rotateEnd'; vx: number; vy: number }
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'zoomBy'; factor: number; x: number; y: number }
  | { type: 'zoomToggle'; x: number; y: number }
  | { type: 'skipArrival' };

interface Click {
  x: number;
  y: number;
  t: number;
  hit: Hit;
}

interface Pressed {
  id: number;
  pointer: PointerKind;
  x0: number;
  y0: number;
  t0: number;
  hit: Hit;
  /** A click let go just before, waiting for its second. */
  first: Click | null;
}

export type State =
  | { kind: 'arrival' }
  | { kind: 'idle'; click: Click | null; peel: string | null }
  | ({ kind: 'pressed' } & Pressed)
  | { kind: 'drag'; id: number; last: Sample[] }
  | { kind: 'release' }
  | { kind: 'rotate'; id: number; last: Sample[] }
  | { kind: 'returnFace' }
  | { kind: 'pan'; id: number; x: number; y: number }
  | { kind: 'pinch'; a: Finger; b: Finger };

interface Sample {
  x: number;
  y: number;
  t: number;
}
interface Finger {
  id: number;
  x: number;
  y: number;
}

export interface Machine {
  state: State;
  /** The touch points down, for the pinch. */
  fingers: Finger[];
}

export const DRAG_PX: Readonly<Record<PointerKind, number>> = { mouse: 6, touch: 10, pen: 10 };
const DOUBLE_MS = 260;
const DOUBLE_PX = 24;
const WHEEL_ZOOM = 0.0015;
/** The zoom of a key or a button (+), its inverse for −. */
export const KEY_ZOOM = 1.25;

export const newMachine = (arriving: boolean): Machine => ({
  state: arriving ? { kind: 'arrival' } : { kind: 'idle', click: null, peel: null },
  fingers: [],
});

const idle = (): State => ({ kind: 'idle', click: null, peel: null });
type Out = { machine: Machine; effects: Effect[] };
const out = (m: Machine, state: State, effects: Effect[] = []): Out => ({ machine: { ...m, state }, effects });

/** The speed of the last samples, px/s. */
function velocity(samples: Sample[]): { vx: number; vy: number } {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const a = samples[0]!;
  const b = samples[samples.length - 1]!;
  const dt = Math.max(1, b.t - a.t) / 1000;
  return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
}
const keep = (samples: Sample[], s: Sample): Sample[] => [...samples.filter(p => s.t - p.t <= 80), s];

/** The effect of a click: on the closed book it opens it (back to its face first); else the half of the view. */
function clickEffects(hit: Hit, view: View): Effect[] {
  if (view.zoomed) return [];
  if (view.closed) return hit.zone === 'none' ? [] : [{ type: 'open' }];
  if (hit.zone !== 'page') return [];
  const side = view.portrait ? hit.half : hit.side;
  return [{ type: 'turn', dir: side === 'right' ? 1 : -1 }];
}

export function step(m: Machine, e: InputEvent, view: View): Out {
  // the fingers down, whatever the state: a second one starts a pinch
  if (e.type === 'down' && e.pointer === 'touch')
    m = { ...m, fingers: [...m.fingers.filter(f => f.id !== e.id), { id: e.id, x: e.x, y: e.y }] };
  if (e.type === 'move') m = { ...m, fingers: m.fingers.map(f => (f.id === e.id ? { id: f.id, x: e.x, y: e.y } : f)) };
  if (e.type === 'up' || e.type === 'cancel') m = { ...m, fingers: m.fingers.filter(f => f.id !== e.id) };
  const s = m.state;

  if (s.kind === 'arrival') {
    if (e.type === 'arrived') return out(m, idle());
    if (e.type === 'down') return out(m, s, [{ type: 'skipArrival' }]);
    return out(m, s);
  }

  if (e.type === 'key') {
    if (e.key === 'zoomIn' || e.key === 'zoomOut')
      return out(m, s, [{ type: 'zoomBy', factor: e.key === 'zoomIn' ? KEY_ZOOM : 1 / KEY_ZOOM, x: NaN, y: NaN }]);
    return out(
      m,
      s,
      view.closed && e.key === 'next' ? [{ type: 'open' }] : [{ type: 'turn', dir: e.key === 'next' ? 1 : -1 }],
    );
  }
  if (e.type === 'wheel') {
    if (s.kind === 'drag' || s.kind === 'rotate' || s.kind === 'pinch') return out(m, s);
    return out(m, s, [{ type: 'zoomBy', factor: Math.exp(-e.deltaY * WHEEL_ZOOM), x: e.x, y: e.y }]);
  }

  // two fingers: zoom, whatever was going on (a page held comes back)
  if (e.type === 'down' && m.fingers.length >= 2 && s.kind !== 'pinch') {
    const [a, b] = m.fingers.slice(-2) as [Finger, Finger];
    const before: Effect[] =
      s.kind === 'drag' ? [{ type: 'dragCancel' }] : s.kind === 'rotate' ? [{ type: 'rotateEnd', vx: 0, vy: 0 }] : [];
    return out(m, { kind: 'pinch', a, b }, before);
  }

  switch (s.kind) {
    case 'idle':
    case 'release':
    case 'returnFace': {
      if (s.kind === 'release' && e.type === 'settled') return out(m, idle());
      if (s.kind === 'returnFace' && e.type === 'faced') return out(m, idle());
      if (e.type === 'down') {
        const first = s.kind === 'idle' ? s.click : null;
        return out(m, { kind: 'pressed', id: e.id, pointer: e.pointer, x0: e.x, y0: e.y, t0: e.t, hit: e.hit, first });
      }
      if (s.kind !== 'idle') return out(m, s);
      if (e.type === 'tick' && s.click && e.t - s.click.t >= DOUBLE_MS)
        return out(m, { ...s, click: null }, clickEffects(s.click.hit, view));
      if (e.type === 'move' && !e.buttons) {
        const corner =
          e.hit.zone === 'page' && e.hit.corner && !view.zoomed && !view.busy ? `${e.hit.side}:${e.hit.corner}` : null;
        if (corner === s.peel) return out(m, s);
        const effects: Effect[] =
          corner && e.hit.zone === 'page' && e.hit.corner
            ? [{ type: 'peel', side: e.hit.side, corner: e.hit.corner }]
            : [{ type: 'unpeel' }];
        return out(m, { ...s, peel: corner }, effects);
      }
      if (e.type === 'leave' && s.peel) return out(m, { ...s, peel: null }, [{ type: 'unpeel' }]);
      return out(m, s);
    }

    case 'pressed': {
      if (e.type === 'cancel' && e.id === s.id) return out(m, idle());
      if (e.type === 'up' && e.id === s.id) {
        const f = s.first;
        if (f && e.t - f.t < DOUBLE_MS && Math.hypot(e.x - f.x, e.y - f.y) < DOUBLE_PX)
          return out(m, idle(), [{ type: 'zoomToggle', x: e.x, y: e.y }]);
        // a click left waiting is fired before this one waits in its turn
        const before = f ? clickEffects(f.hit, view) : [];
        return out(m, { kind: 'idle', click: { x: e.x, y: e.y, t: e.t, hit: s.hit }, peel: null }, before);
      }
      if (e.type === 'move' && e.id === s.id) {
        if (Math.hypot(e.x - s.x0, e.y - s.y0) < DRAG_PX[s.pointer]) return out(m, s);
        const samples = [
          { x: s.x0, y: s.y0, t: s.t0 },
          { x: e.x, y: e.y, t: e.t },
        ];
        if (view.zoomed)
          return out(m, { kind: 'pan', id: s.id, x: e.x, y: e.y }, [{ type: 'pan', dx: e.x - s.x0, dy: e.y - s.y0 }]);
        if (s.hit.zone === 'closed' && (view.turnedAway || !s.hit.edge))
          return out(m, { kind: 'rotate', id: s.id, last: samples }, [
            { type: 'rotateBy', dx: e.x - s.x0, dy: e.y - s.y0 },
          ]);
        if (((s.hit.zone === 'page' && s.hit.grab) || s.hit.zone === 'closed') && !view.busy)
          return out(m, { kind: 'drag', id: s.id, last: samples }, [
            { type: 'dragStart', x: s.x0, y: s.y0, hit: s.hit },
            { type: 'dragMove', x: e.x, y: e.y },
          ]);
        return out(m, idle());
      }
      return out(m, s);
    }

    case 'drag': {
      if (e.type === 'move' && e.id === s.id)
        return out(m, { ...s, last: keep(s.last, { x: e.x, y: e.y, t: e.t }) }, [{ type: 'dragMove', x: e.x, y: e.y }]);
      if (e.type === 'up' && e.id === s.id) {
        const last = keep(s.last, { x: e.x, y: e.y, t: e.t });
        return out(m, { kind: 'release' }, [{ type: 'dragEnd', ...velocity(last) }]);
      }
      if (e.type === 'cancel' && e.id === s.id) return out(m, { kind: 'release' }, [{ type: 'dragCancel' }]);
      return out(m, s);
    }

    case 'rotate': {
      if (e.type === 'move' && e.id === s.id) {
        const prev = s.last[s.last.length - 1]!;
        return out(m, { ...s, last: keep(s.last, { x: e.x, y: e.y, t: e.t }) }, [
          { type: 'rotateBy', dx: e.x - prev.x, dy: e.y - prev.y },
        ]);
      }
      if ((e.type === 'up' || e.type === 'cancel') && e.id === s.id) {
        const v = e.type === 'up' ? velocity(keep(s.last, { x: e.x, y: e.y, t: e.t })) : { vx: 0, vy: 0 };
        return out(m, { kind: 'returnFace' }, [{ type: 'rotateEnd', ...v }]);
      }
      return out(m, s);
    }

    case 'pan': {
      if (e.type === 'move' && e.id === s.id)
        return out(m, { ...s, x: e.x, y: e.y }, [{ type: 'pan', dx: e.x - s.x, dy: e.y - s.y }]);
      if ((e.type === 'up' || e.type === 'cancel') && e.id === s.id) return out(m, idle());
      return out(m, s);
    }

    case 'pinch': {
      if (e.type === 'move' && (e.id === s.a.id || e.id === s.b.id)) {
        const a = e.id === s.a.id ? { ...s.a, x: e.x, y: e.y } : s.a;
        const b = e.id === s.b.id ? { ...s.b, x: e.x, y: e.y } : s.b;
        const before = Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y);
        const after = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const prevMid = { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 };
        const effects: Effect[] = [];
        if (before > 0 && after > 0) effects.push({ type: 'zoomBy', factor: after / before, x: mid.x, y: mid.y });
        if (view.zoomed || after / before > 1)
          effects.push({ type: 'pan', dx: mid.x - prevMid.x, dy: mid.y - prevMid.y });
        return out(m, { kind: 'pinch', a, b }, effects);
      }
      if ((e.type === 'up' || e.type === 'cancel') && (e.id === s.a.id || e.id === s.b.id)) return out(m, idle());
      return out(m, s);
    }
  }
  return out(m, s);
}
