// The view of the interactive canvas (design.md § 8): Fabric's viewportTransform, never a canvas the board's size.
// The board is centred in the free area (between the tools and the layers, under the top bar, above the bottom
// bars), given by the editor in the host's px. Until the person zooms or pans, the view keeps fitting the board
// (the panel resized, the board grown); after, it stays where they put it, until « Ajuster » (Ctrl+0).
import { Point, type Canvas } from 'fabric';
import type { Pt, Rect } from '@slopesque/draw';
import type { ViewControl, ViewState } from '../engine/types';

const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 32;
/** Fitting never enlarges a small board beyond this (an emoji of 128 px stays readable, not blurry). */
const FIT_MAX = 4;
/** Room kept around the board when fitting (px). */
const FIT_PAD = 12;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** The zoom and offset that fit a board in a frame, centred. */
export function fitTransform(board: { width: number; height: number }, frame: Rect) {
  const w = Math.max(1, frame.w - 2 * FIT_PAD);
  const h = Math.max(1, frame.h - 2 * FIT_PAD);
  const zoom = clampZoom(Math.min(w / board.width, h / board.height, FIT_MAX));
  return {
    zoom,
    x: frame.x + (frame.w - board.width * zoom) / 2,
    y: frame.y + (frame.h - board.height * zoom) / 2,
  };
}

export class FabricView implements ViewControl {
  private frame: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private board = { width: 1, height: 1 };
  /** The person moved the view: a resize keeps it. */
  private moved = false;

  constructor(
    private readonly canvas: Canvas,
    private readonly emit: (v: ViewState) => void,
  ) {}

  get(): ViewState {
    const v = this.canvas.viewportTransform;
    return { zoom: this.canvas.getZoom(), x: v[4], y: v[5] };
  }

  /** The board's size (a new document, « Libre » grown). */
  setBoard(width: number, height: number) {
    if (width === this.board.width && height === this.board.height) return;
    this.board = { width, height };
    if (!this.moved) this.fit();
  }

  setFrame(frame: Rect) {
    this.frame = frame;
    if (!this.moved) this.fit();
  }

  private centre(): Pt {
    return { x: this.frame.x + this.frame.w / 2, y: this.frame.y + this.frame.h / 2 };
  }

  zoomTo(zoom: number, at: Pt = this.centre()) {
    this.canvas.zoomToPoint(new Point(at.x, at.y), clampZoom(zoom));
    this.moved = true;
    this.changed();
  }

  zoomBy(factor: number, at?: Pt) {
    this.zoomTo(this.canvas.getZoom() * factor, at);
  }

  panBy(dx: number, dy: number) {
    this.canvas.relativePan(new Point(dx, dy));
    this.moved = true;
    this.changed();
  }

  fit() {
    const { zoom, x, y } = fitTransform(this.board, this.frame);
    this.canvas.setViewportTransform([zoom, 0, 0, zoom, x, y]);
    this.moved = false;
    this.changed();
  }

  actual() {
    const c = this.centre();
    this.canvas.setViewportTransform([1, 0, 0, 1, c.x - this.board.width / 2, c.y - this.board.height / 2]);
    this.moved = true;
    this.changed();
  }

  private changed() {
    this.canvas.requestRenderAll();
    this.emit(this.get());
  }
}

/** The view control of an engine whose view exists once mounted (before: a zoom of 1, nothing moves). */
export const viewControl = (view: () => ViewControl | null): ViewControl => ({
  get: () => view()?.get() ?? { zoom: 1, x: 0, y: 0 },
  zoomTo: (z, at) => view()?.zoomTo(z, at),
  zoomBy: (k, at) => view()?.zoomBy(k, at),
  panBy: (dx, dy) => view()?.panBy(dx, dy),
  fit: () => view()?.fit(),
  actual: () => view()?.actual(),
  setFrame: r => view()?.setFrame(r),
});
