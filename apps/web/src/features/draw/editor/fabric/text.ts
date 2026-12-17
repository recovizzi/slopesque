// Texts on Fabric (spec « Texte et polices »). A text layer is a Fabric text built once its font is ready (until then
// an empty box of its estimated size, built again when the font has loaded: `pending`); a text box is a BoxText
// (box-text.ts: its lines wrapped in its box, its size fitted). Writing one is Fabric's IText, the « writer », put over
// the layer's object (hidden meanwhile) or, for a new text, on top: its box grows from where it reads — its
// alignment's side and its top — (a text box's stays, its text fitted again at each change), Fabric writes in its
// hidden textarea (accents, IME, Entrée, Échap). Starting: `write` (a new text, from the Texte tool), a click on a
// text in text mode, a double click on one in select mode. Every end goes through Fabric's exit of the writing —
// Échap, a click beside it, the textarea's focus gone (a control of the overlay), another mode, a new document shown
// —, then, after Fabric is done with the event (a microtask), the writer leaves and `written` reports the layer as
// written; the editor makes it ONE operation. While writing in text mode, only the writer can be pointed at (a click
// inside moves the caret, any other click ends the writing), and a press on the canvas keeps the focus in the
// textarea.
import {
  cache,
  FabricText,
  IText,
  Rect,
  type Canvas,
  type FabricObject,
  type TPointerEvent,
  type TPointerEventInfo,
  type TextStyle,
} from 'fabric';
import { estimateText, type Id, type Pt, type TextLayer } from '@slopesque/draw';
import type { EngineEvents, EngineMode, EnginePointer, EngineTheme, Written } from '../engine/types';
import { fontStack } from '../fonts/families';
import { fontReady, loadFonts } from '../fonts/load';
import type { Built } from './build';
import { place } from './place';
import type { LayerScene } from './scene';
import { BoxText, isBoxed } from './box-text';

const looks = (l: TextLayer) => ({
  left: 0,
  top: 0,
  fontFamily: fontStack(l.font),
  fontSize: l.size,
  fontWeight: l.weight,
  fontStyle: l.italic ? ('italic' as const) : ('normal' as const),
  textAlign: l.align,
  lineHeight: l.lineHeight,
  fill: l.fill,
  stroke: l.stroke?.paint ?? null,
  strokeWidth: l.stroke?.width ?? 0,
});

/** A text layer's object (centred on its origin), or the box standing for it while its font loads; `styles`: some
 *  characters drawn otherwise (a « Machine à écrire »'s graphemes still to come: fabric/drawn.ts). */
export function buildText(l: TextLayer, styles?: TextStyle): Built {
  if (fontReady(l.font)) {
    const o = { ...looks(l), ...(styles && { styles }) };
    return { obj: isBoxed(l) ? BoxText.of(l, o) : new FabricText(l.text, o), centre: { x: 0, y: 0 } };
  }
  const { w, h } = estimateText(l);
  return {
    obj: new Rect({ left: 0, top: 0, width: w, height: h, fill: null, stroke: null, strokeWidth: 0 }),
    centre: { x: 0, y: 0 },
    // Fabric's measures of the family, if any were taken with the fallback, are wrong now
    pending: loadFonts([l.font]).then(() => cache.clearFontCache(fontStack(l.font))),
  };
}

/** What the writer needs of the engine. */
export interface WriterHost {
  /** Its mode, Space held, its colours. */
  state(): { mode: EngineMode; held: boolean; theme: EngineTheme | null };
  hit(p: Pt): Id | null;
  /** Runs `f` without reporting the selection it changes. */
  quietly(f: () => void): void;
  /** Reports to the editor: `written`, and in text mode a press away from any text (`pointer`, the tool's). */
  emit(f: (l: EngineEvents) => void): void;
  /** The writing began or ended: the engine's targets and cursor follow, and once it ended, its selection. */
  changed(): void;
}

interface Session {
  obj: IText | BoxText;
  layer: TextLayer;
  created: boolean;
  /** The layer's own object, hidden while it is written. */
  hidden: FabricObject | undefined;
  /** The objects that could not be pointed at while writing in text mode, and whether they could before. */
  muted: Map<FabricObject, boolean>;
}

export class TextWriter {
  private session: Session | null = null;
  private pressed: { kind: 'tool' } | { kind: 'text'; layer: TextLayer } | { kind: 'ended' } | null = null;
  private wasWriting = false;
  /** A press on the canvas is under way (a writing it ends leaves the choice to the canvas). */
  private pressing = false;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly canvas: Canvas,
    private readonly scene: LayerScene,
    private readonly host: WriterHost,
  ) {
    const keepFocus = (e: MouseEvent) => {
      if (this.session) e.preventDefault();
    };
    canvas.upperCanvasEl.addEventListener('mousedown', keepFocus);
    this.off.push(
      () => canvas.upperCanvasEl.removeEventListener('mousedown', keepFocus),
      canvas.on('mouse:down:before', () => {
        this.wasWriting = !!this.session;
        this.pressing = true;
      }),
      canvas.on('mouse:down', o => this.down(o)),
      canvas.on('mouse:move', o => this.pressed?.kind === 'tool' && this.pointer('move', o)),
      canvas.on('mouse:up', o => this.up(o)),
      canvas.on('mouse:dblclick', o => {
        const { mode, held } = host.state();
        if (mode.kind !== 'select' || held || this.session) return;
        const l = this.textAt(o.scenePoint);
        if (l) this.start(l, false, o.e);
      }),
    );
  }

  writing(): boolean {
    return this.session !== null;
  }

  /** Writes this text (`created`: not in the document yet); the caret at the pointer of `e`, else at its end. */
  start(layer: TextLayer, created: boolean, e?: TPointerEvent) {
    this.end();
    if (!fontReady(layer.font)) return void loadFonts([layer.font]).then(() => this.start(layer, created));
    const { canvas, host } = this;
    const { mode, theme } = host.state();
    const options = {
      ...looks(layer),
      opacity: layer.opacity,
      objectCaching: false,
      hasControls: false,
      lockMovementX: true,
      lockMovementY: true,
      ...(theme && { selectionColor: theme.selection, editingBorderColor: theme.accent }),
    };
    const obj = isBoxed(layer) ? BoxText.of(layer, options) : new IText(layer.text, options);
    place(obj, layer.t, { x: 0, y: 0 });
    if (obj instanceof BoxText) obj.on('changed', () => obj.refit());
    else {
      // the text grows from where it reads: its alignment's side, its top (a box stays as it is)
      const anchor = obj.getPointByOrigin(layer.align, 'top');
      obj.set({ originX: layer.align, originY: 'top' });
      obj.setPositionByOrigin(anchor, layer.align, 'top');
      obj.setCoords();
    }
    const hidden = created ? undefined : this.scene.objectOf(layer.id);
    const s: Session = { obj, layer, created, hidden, muted: new Map() };
    this.session = s;
    host.quietly(() => {
      canvas.discardActiveObject();
      const at = hidden ? canvas.getObjects().indexOf(hidden) : -1;
      if (at >= 0) canvas.insertAt(at + 1, obj);
      else canvas.add(obj);
      hidden?.set({ visible: false });
      if (mode.kind !== 'select')
        for (const o of canvas.getObjects())
          if (o !== obj) {
            s.muted.set(o, o.evented);
            o.evented = false;
          }
      canvas.setActiveObject(obj);
    });
    host.changed();
    obj.on('editing:exited', () => this.finish(s));
    obj.selectionStart = obj.selectionEnd = e ? obj.getSelectionStartFromPointer(e) : layer.text.length;
    obj.enterEditing();
    obj.hiddenTextarea?.addEventListener('blur', () => {
      if (obj.isEditing) obj.exitEditing();
    });
    canvas.requestRenderAll();
  }

  /** Ends the writing under way (reported, as every end is). */
  end() {
    const s = this.session;
    if (s?.obj.isEditing) s.obj.exitEditing();
    else if (s) this.finish(s);
  }

  /** The engine is going: the writing is dropped, nothing reported. */
  dispose() {
    const s = this.session;
    this.session = null;
    if (s?.obj.isEditing) s.obj.exitEditingImpl();
    for (const off of this.off) off();
  }

  /** The writing ended: once Fabric is done with the event, the writer leaves and the layer is reported. */
  private finish(s: Session) {
    if (this.session !== s) return;
    this.session = null;
    const chosen = !this.pressing;
    queueMicrotask(() => {
      const { canvas, host } = this;
      host.quietly(() => canvas.remove(s.obj));
      if (s.hidden && this.scene.objectOf(s.layer.id) === s.hidden) s.hidden.set({ visible: true });
      for (const [o, evented] of s.muted) o.evented = evented;
      host.changed();
      canvas.requestRenderAll();
      const text = s.obj.text;
      const c = s.obj.getCenterPoint();
      const t = text === s.layer.text || s.layer.box ? s.layer.t : { ...s.layer.t, x: round(c.x), y: round(c.y) };
      const w: Written = { layer: { ...s.layer, text, t }, created: s.created, chosen };
      host.emit(l => l.written?.(w));
    });
  }

  /** The text that a click at `p` writes again: the top layer there, a text neither locked nor hidden. */
  private textAt(p: Pt): TextLayer | null {
    const id = this.host.hit(p);
    const l = id ? this.scene.layerOf(id) : undefined;
    return l?.kind === 'text' && !l.locked && !l.hidden ? l : null;
  }

  private pointer(type: EnginePointer['type'], o: TPointerEventInfo) {
    const e: EnginePointer = {
      type,
      p: { x: o.scenePoint.x, y: o.scenePoint.y },
      screen: { x: o.viewportPoint.x, y: o.viewportPoint.y },
      shift: o.e.shiftKey,
      alt: o.e.altKey,
      ctrl: o.e.ctrlKey || o.e.metaKey,
    };
    this.host.emit(l => l.pointer?.(e));
  }

  /** Text mode: a press that ends a writing does nothing else; one on a text writes it; another is the tool's. */
  private down(o: TPointerEventInfo) {
    this.pressed = null;
    const { mode, held } = this.host.state();
    if (mode.kind !== 'text' || held) return;
    if (this.wasWriting) return void (this.pressed = { kind: 'ended' });
    const l = this.textAt(o.scenePoint);
    if (l) return void (this.pressed = { kind: 'text', layer: l });
    this.pressed = { kind: 'tool' };
    this.pointer('down', o);
  }

  private up(o: TPointerEventInfo) {
    this.pressing = false;
    const p = this.pressed;
    this.pressed = null;
    if (p?.kind === 'text') this.start(p.layer, false, o.e);
    else if (p?.kind === 'tool') this.pointer('up', o);
  }
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
