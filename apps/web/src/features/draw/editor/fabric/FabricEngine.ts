// The DrawEngine on Fabric.js 7 (design.md § 6): the interactive canvas — its canvases made by Fabric and put into the
// editor's host, sized to it × devicePixelRatio (retina scaling) —, the board painted around the layers (board.ts),
// the layers reconciled with the document (scene.ts), the view (view.ts), the selection's gestures (gestures.ts), the
// pointer (pointer.ts), and what a tool previews (layers being drawn, guides). One write direction: the engine reports,
// the editor writes the document, `show` brings the objects in line.
import { ActiveSelection, Canvas, FabricObject, Point } from 'fabric';
import { formatColour, type DrawDocument, type Guide, type Id, type Pt, type TextLayer } from '@slopesque/draw';
import type {
  ChosenNode,
  DrawEngine,
  EngineEvents,
  EngineMode,
  EnginePointer,
  EngineTheme,
  Preview,
  PreviewMark,
  Snapper,
  ViewControl,
} from '../engine/types';
import type { DrawBlobs } from '../types';
import { paintBoard, paintOver } from './board';
import { buildLayer, type BuildContext } from './build';
import { attachGestures } from './gestures';
import { handles } from './handles';
import type { ImageCache } from './images';
import { paintMarks } from './marks';
import { place } from './place';
import { attachPointer } from './pointer';
import { PointsMode } from './points';
import { LayerScene } from './scene';
import { TextWriter } from './text';
import { FabricView } from './view';

export class FabricEngine implements DrawEngine {
  private canvas: Canvas | null = null;
  private scene: LayerScene | null = null;
  private fview: FabricView | null = null;
  private points: PointsMode | null = null;
  private writer: TextWriter | null = null;
  private resize: ResizeObserver | null = null;
  private colours: EngineTheme | null = null;
  private doc: DrawDocument | null = null;
  private readonly ctx: BuildContext;
  private readonly listeners = new Set<EngineEvents>();
  private wanted: readonly Id[] = [];
  private muting = 0;
  private current: EngineMode = { kind: 'select' };
  private held = false;
  private snap: Snapper | null = null;
  private guides: readonly Guide[] = [];
  private previewed: { objects: FabricObject[]; guides: readonly Guide[]; marks: readonly PreviewMark[] } = {
    objects: [],
    guides: [],
    marks: [],
  };

  readonly view: ViewControl = {
    get: () => this.fview?.get() ?? { zoom: 1 },
    zoomTo: (z, at) => this.fview?.zoomTo(z, at),
    zoomBy: (k, at) => this.fview?.zoomBy(k, at),
    panBy: (dx, dy) => this.fview?.panBy(dx, dy),
    fit: () => this.fview?.fit(),
    actual: () => this.fview?.actual(),
    setFrame: r => this.fview?.setFrame(r),
  };

  constructor(images: ImageCache) {
    this.ctx = { blobs: new Map(), images };
  }

  mount(host: HTMLElement, theme: EngineTheme) {
    this.colours = theme;
    Object.assign(FabricObject.ownDefaults, handles(theme));
    const canvas = new Canvas(undefined, {
      width: host.clientWidth,
      height: host.clientHeight,
      enableRetinaScaling: true,
      preserveObjectStacking: true,
      uniformScaling: true,
      renderOnAddRemove: false,
      stopContextMenu: true,
      selectionColor: theme.selection,
      selectionBorderColor: theme.accent,
      selectionLineWidth: 1.5,
    });
    this.canvas = canvas;
    host.append(canvas.wrapperEl);
    this.fview = new FabricView(canvas, v => this.each(l => l.view?.(v)));
    this.scene = new LayerScene(canvas, this.ctx, () => this.doc && this.show(this.doc, this.ctx.blobs, null));
    canvas.on(
      'before:render',
      ({ ctx }) => this.doc && this.colours && paintBoard(ctx, canvas, this.doc, this.colours),
    );
    canvas.on('after:render', ({ ctx }) => {
      if (ctx !== canvas.getContext() || !this.doc || !this.colours) return;
      paintOver(ctx, canvas, this.doc, this.colours, [...this.guides, ...this.previewed.guides]);
      paintMarks(ctx, canvas, this.previewed.marks, this.colours);
    });
    canvas.on('mouse:dblclick', ({ scenePoint }) => {
      const p = { x: scenePoint.x, y: scenePoint.y };
      this.each(l => l.doubleClick?.({ p, id: this.hit(p) }));
    });
    attachGestures(canvas, {
      scene: this.scene,
      snapper: () => this.snap,
      setGuides: g => {
        if (g.length || this.guides.length) canvas.requestRenderAll();
        this.guides = g;
      },
      transformed: changes => this.each(l => l.transformed?.(changes)),
      selected: ids => {
        this.wanted = ids;
        this.each(l => l.selection?.(ids));
      },
      muted: () => this.muting > 0,
    });
    attachPointer(canvas, {
      mode: () => this.current,
      spaceHeld: () => this.held,
      view: this.fview,
      pointer: (e: EnginePointer) => this.each(l => l.pointer?.(e)),
    });
    this.points = new PointsMode(canvas, this.scene, {
      now: () => ({ mode: this.current, space: this.held, doc: this.doc, wanted: this.wanted, theme: this.colours }),
      hit: p => this.hit(p),
      emit: f => this.each(f),
    });
    this.writer = new TextWriter(canvas, this.scene, {
      state: () => ({ mode: this.current, held: this.held, theme: this.colours }),
      hit: p => this.hit(p),
      quietly: f => this.quietly(f),
      emit: f => this.each(f),
      changed: () => {
        this.interaction();
        if (!this.writer?.writing()) this.select(this.wanted);
      },
    });
    this.resize = new ResizeObserver(() => {
      canvas.setDimensions({ width: host.clientWidth, height: host.clientHeight });
      canvas.requestRenderAll();
    });
    this.resize.observe(host);
    this.mode(this.current);
  }

  async dispose() {
    const canvas = this.canvas;
    if (!canvas) return;
    this.writer?.dispose();
    this.canvas = this.scene = this.fview = this.points = this.writer = null;
    this.resize?.disconnect();
    this.listeners.clear();
    canvas.wrapperEl.remove(); // at once: a remount (StrictMode) never meets the canvases being released
    await canvas.dispose();
  }

  theme(theme: EngineTheme) {
    this.colours = theme;
    Object.assign(FabricObject.ownDefaults, handles(theme));
    if (!this.canvas) return;
    for (const o of this.canvas.getObjects()) o.set(handles(theme));
    this.canvas.set({ selectionColor: theme.selection, selectionBorderColor: theme.accent });
    this.canvas.requestRenderAll();
  }

  show(doc: DrawDocument, blobs: DrawBlobs, frame: Id | null) {
    void frame; // TODO(M4): the frame shown by animated layers
    this.writer?.end(); // a new document ends a writing (reported once Fabric is done)
    this.doc = doc;
    this.ctx.blobs = blobs;
    if (!this.canvas || !this.scene || !this.fview) return;
    this.fview.setBoard(doc.canvas.width, doc.canvas.height);
    const scene = this.scene;
    this.quietly(() => {
      this.canvas?.discardActiveObject();
      scene.show(doc);
      this.applySelection();
    });
    this.raisePreview();
    this.canvas.requestRenderAll();
  }

  mode(m: EngineMode) {
    this.writer?.end();
    this.current = m;
    this.interaction();
    this.quietly(() => {
      this.canvas?.discardActiveObject();
      this.applySelection();
    });
    this.canvas?.requestRenderAll();
  }

  select(ids: readonly Id[]) {
    this.wanted = ids;
    // already the canvas' choice (it reported it): leave Fabric's selection alone, a gesture may be starting with it
    const active = this.canvas?.getActiveObjects().flatMap(o => this.scene?.idOf(o) ?? []) ?? [];
    if (this.current.kind === 'select' && active.length === ids.length && ids.every(id => active.includes(id))) return;
    this.quietly(() => {
      this.canvas?.discardActiveObject();
      this.applySelection();
    });
    this.canvas?.requestRenderAll();
  }

  chooseNode(node: ChosenNode | null) {
    this.points?.choose(node);
  }

  preview(p: Preview | null) {
    const canvas = this.canvas;
    if (!canvas) return;
    this.points?.previewNodes(p?.nodes ?? null);
    canvas.remove(...this.previewed.objects);
    const objects = (p?.layers ?? []).map(l => {
      const b = buildLayer(l, this.ctx);
      place(b.obj, l.t, b.centre);
      b.obj.set({ selectable: false, evented: false, opacity: l.opacity, objectCaching: false });
      return b.obj;
    });
    if (objects.length) canvas.add(...objects);
    this.previewed = { objects, guides: p?.guides ?? [], marks: p?.marks ?? [] };
    canvas.requestRenderAll();
  }

  space(held: boolean) {
    if (held === this.held) return;
    this.held = held;
    this.interaction();
  }

  snapper(s: Snapper | null) {
    this.snap = s;
  }

  hit(p: Pt): Id | null {
    const scene = this.scene;
    if (!scene || !this.doc) return null;
    const at = new Point(p.x, p.y);
    for (const l of [...this.doc.layers].reverse()) {
      const o = scene.objectOf(l.id);
      if (o?.visible && o.containsPoint(at)) return l.id;
    }
    return null;
  }

  sample(p: Pt) {
    const canvas = this.canvas;
    if (!canvas || !this.doc || p.x < 0 || p.y < 0 || p.x >= this.doc.canvas.width || p.y >= this.doc.canvas.height)
      return null;
    const v = canvas.viewportTransform;
    const k = canvas.getRetinaScaling();
    const [r, g, b, a] = canvas
      .getContext()
      .getImageData(Math.floor((p.x * v[0] + v[4]) * k), Math.floor((p.y * v[3] + v[5]) * k), 1, 1).data;
    return formatColour({ r, g, b, a: a / 255 });
  }

  editing() {
    return this.writer?.writing() ?? false;
  }

  write(layer: TextLayer) {
    this.writer?.start(layer, true);
  }

  on(events: EngineEvents) {
    this.listeners.add(events);
    return () => void this.listeners.delete(events);
  }

  private each(f: (l: EngineEvents) => void) {
    for (const l of this.listeners) f(l);
  }

  /** Fabric chooses objects for the engine itself: no `selection` event. */
  private quietly(f: () => void) {
    this.muting++;
    try {
      f();
    } finally {
      this.muting--;
    }
  }

  /** The selection the editor wants, shown in select mode (the handles belong to the Sélection tool). */
  private applySelection() {
    const canvas = this.canvas;
    const scene = this.scene;
    if (!canvas || !scene || this.current.kind !== 'select') return;
    const objs = this.wanted.flatMap(id => {
      const o = scene.objectOf(id);
      return o?.visible ? [o] : [];
    });
    if (objs.length === 1) canvas.setActiveObject(objs[0]);
    else if (objs.length > 1) canvas.setActiveObject(new ActiveSelection(objs, { canvas }));
  }

  /** Selecting, finding targets and the cursor follow the mode and Space. */
  private interaction() {
    const canvas = this.canvas;
    if (!canvas) return;
    const selecting = this.current.kind === 'select' && !this.held;
    canvas.selection = selecting;
    canvas.skipTargetFind = !selecting && !this.writer?.writing(); // a writer is found (alone, out of select mode)
    const m = this.current;
    canvas.defaultCursor = this.held
      ? 'grab'
      : m.kind === 'pointer'
        ? m.cursor
        : m.kind === 'text'
          ? 'text'
          : 'default';
    canvas.setCursor(canvas.defaultCursor);
  }

  /** The preview's objects stay above the layers. */
  private raisePreview() {
    const canvas = this.canvas;
    if (!canvas || !this.previewed.objects.length) return;
    for (const o of this.previewed.objects) canvas.bringObjectToFront(o);
  }
}
