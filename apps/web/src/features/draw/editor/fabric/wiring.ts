// The interactive canvas wired to its engine (FabricEngine's `mount`): what is painted around the layers
// (painting.ts: the board, the guides of a move, a tool's marks, an evolving layer's way, the rest of the project),
// the selection's gestures (gestures.ts) and the pointer (pointer.ts). Each reads the engine through `WiredEngine` and
// reports to its listeners; the guides a move snapped to are kept here, between the gestures and the painting.
import type { DrawDocument, Guide, Id, Pt } from '@slopesque/draw';
import type { EngineEvents, EngineMode, EngineTheme, RestView, Snapper } from '../engine/types';
import type { HostMarks } from '../host';
import type { DrawCanvas } from './canvas';
import { attachGestures } from './gestures';
import { attachPainting } from './painting';
import { attachPointer } from './pointer';
import type { PreviewLayers } from './preview';
import type { LayerScene } from './scene';
import type { FabricView } from './view';

/** What the wiring reads from the engine, and where it reports. */
export interface WiredEngine {
  scene: LayerScene;
  view: FabricView;
  previewed: PreviewLayers;
  doc(): DrawDocument | null;
  theme(): EngineTheme | null;
  rest(): RestView | null;
  hostMarks(): HostMarks | null;
  snapper(): Snapper | null;
  mode(): EngineMode;
  spaceHeld(): boolean;
  /** The engine is choosing objects itself: no `selection` event. */
  muted(): boolean;
  /** The layer at a point of the document (a double click's). */
  hit(p: Pt): Id | null;
  /** The layers a gesture chose. */
  chose(ids: readonly Id[]): void;
  emit(f: (l: EngineEvents) => void): void;
}

export function wireCanvas(canvas: DrawCanvas, e: WiredEngine) {
  let guides: readonly Guide[] = [];
  attachPainting(canvas, () => {
    const doc = e.doc();
    const theme = e.theme();
    if (!doc || !theme) return null;
    const p = e.previewed;
    const { marks, motion } = p;
    return { doc, theme, guides: [...guides, ...p.guides], marks, motion, rest: e.rest(), hostMarks: e.hostMarks() };
  });
  attachGestures(canvas, {
    scene: e.scene,
    snapper: () => e.snapper(),
    setGuides: g => {
      if (g.length || guides.length) canvas.requestRenderAll();
      guides = g;
    },
    transformed: (changes, turned) => e.emit(l => l.transformed?.(changes, turned)),
    selected: ids => e.chose(ids),
    muted: () => e.muted(),
  });
  attachPointer(canvas, {
    mode: () => e.mode(),
    spaceHeld: () => e.spaceHeld(),
    view: e.view,
    pointer: p => e.emit(l => l.pointer?.(p)),
    doubleClick: p => e.emit(l => l.doubleClick?.({ p, id: e.hit(p) })),
  });
}
