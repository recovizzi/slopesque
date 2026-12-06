// The DrawEngine on Fabric.js 7 (design.md § 6): the interactive canvas (canvas.ts: Fabric's, the chosen layer keeping
// the grab; sized to its host × devicePixelRatio), what is painted around the layers (painting.ts: the board, the rest
// of the project around a composition, an evolving layer's way), the layers reconciled with the level shown on its
// frame (scene.ts), the view (view.ts), the selection's gestures (gestures.ts), the pointer (pointer.ts), the points
// mode (points.ts), the writing of a text (text.ts), what a tool previews (preview.ts), what lies at a point
// (probe.ts). One write direction: the engine reports, the editor writes the document, `show` aligns the objects.
import { ActiveSelection, FabricObject } from 'fabric';
import type { DrawDocument, Guide, Id, Pt, TextLayer } from '@slopesque/draw';
import type {
  ChosenNode,
  DrawEngine,
  EngineEvents,
  EngineMode,
  EnginePointer,
  EngineTheme,
  Preview,
  RestView,
  Snapper,
  ViewControl,
} from '../engine/types';
import type { DrawBlobs } from '../types';
import type { BuildContext } from './build';
import { DrawCanvas } from './canvas';
import type { CellCache } from './frames';
import { attachGestures } from './gestures';
import { handles } from './handles';
import type { KitCaches } from './index';
import { attachPainting } from './painting';
import { attachPointer, cursorOf } from './pointer';
import { PointsMode } from './points';
import { PreviewLayers } from './preview';
import { grabLayer, hitLayer, sampleColour } from './probe';
import { LayerScene } from './scene';
import { TextWriter } from './text';
import { FabricView } from './view';

export class FabricEngine implements DrawEngine {
  private canvas: DrawCanvas | null = null;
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
  private previewed: PreviewLayers | null = null;
  private readonly cells: CellCache;
  private onionOn = false;
  private restView: RestView | null = null;

  readonly view: ViewControl = {
    get: () => this.fview?.get() ?? { zoom: 1 },
    zoomTo: (z, at) => this.fview?.zoomTo(z, at),
    zoomBy: (k, at) => this.fview?.zoomBy(k, at),
    panBy: (dx, dy) => this.fview?.panBy(dx, dy),
    fit: () => this.fview?.fit(),
    actual: () => this.fview?.actual(),
    setFrame: r => this.fview?.setFrame(r),
  };

  constructor({ images, cells, comps }: KitCaches) {
    this.ctx = { blobs: new Map(), images, comps };
    this.cells = cells;
  }

  mount(host: HTMLElement, theme: EngineTheme) {
    this.colours = theme;
    Object.assign(FabricObject.ownDefaults, handles(theme));
    const canvas = new DrawCanvas(undefined, {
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
    this.scene = new LayerScene(canvas, this.ctx, () => this.onion(this.onionOn));
    const previewed = new PreviewLayers(canvas, this.ctx);
    this.previewed = previewed;
    attachPainting(canvas, () =>
      this.doc && this.colours
        ? {
            doc: this.doc,
            theme: this.colours,
            guides: [...this.guides, ...previewed.guides],
            marks: previewed.marks,
            motion: previewed.motion,
            rest: this.restView,
          }
        : null,
    );
    attachGestures(canvas, {
      scene: this.scene,
      snapper: () => this.snap,
      setGuides: g => {
        if (g.length || this.guides.length) canvas.requestRenderAll();
        this.guides = g;
      },
      transformed: (changes, turned) => this.each(l => l.transformed?.(changes, turned)),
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
      doubleClick: p => this.each(l => l.doubleClick?.({ p, id: this.hit(p) })),
    });
    this.points = new PointsMode(canvas, this.scene, {
      now: () => ({ mode: this.current, space: this.held, doc: this.doc, wanted: this.wanted, theme: this.colours }),
      grab: p => (this.scene && this.doc ? grabLayer(this.scene, this.doc, p, this.wanted) : null),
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
    this.canvas = this.scene = this.fview = this.points = this.writer = this.previewed = null;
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
    this.writer?.end(); // a new document ends a writing (reported once Fabric is done)
    this.doc = doc;
    this.ctx.blobs = blobs;
    this.ctx.anim = { doc, frame: doc.timeline ? frame : null, onion: this.onionOn, cells: this.cells };
    if (!this.canvas || !this.scene || !this.fview) return;
    this.fview.setBoard(doc.canvas.width, doc.canvas.height);
    const scene = this.scene;
    this.quietly(() => {
      this.canvas?.discardActiveObject();
      scene.show(doc);
      this.applySelection();
    });
    this.previewed?.raise();
    this.canvas.requestRenderAll();
  }

  /** Also the document shown again as it is (a picture decoded). */
  onion(on: boolean) {
    this.onionOn = on;
    if (this.doc) this.show(this.doc, this.ctx.blobs, this.ctx.anim?.frame ?? null);
  }

  rest(view: RestView | null) {
    this.restView = view;
    this.canvas?.requestRenderAll();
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
    this.points?.previewNodes(p?.nodes ?? null);
    this.previewed?.show(p);
    this.canvas?.requestRenderAll();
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
    return this.scene && this.doc ? hitLayer(this.scene, this.doc, p) : null;
  }

  sample(p: Pt) {
    return this.canvas && this.doc ? sampleColour(this.canvas, this.doc, p) : null;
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
    canvas.defaultCursor = cursorOf(this.current, this.held);
    canvas.setCursor(canvas.defaultCursor);
  }
}
