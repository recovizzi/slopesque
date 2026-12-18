// The engine's surface for its hosts (the studio's preview, the home animation, the reader, the lab): its options,
// its events, its state.
import type { Background } from '@slopesque/book';
import type { AudioSnapshot } from '../audio/types.js';
import type { EngineBinding, EngineBook } from '../book/source.js';
import type { Quality } from '../quality.js';
import type { Level } from '../textures/keys.js';

export interface EngineOptions {
  /** The canvas the host made (the engine builds no element of the page). */
  canvas: HTMLCanvasElement;
  book: EngineBook;
  /** Where the keys are listened to (the reader's window, the preview's frame); null: none. */
  keys?: HTMLElement | Window | null;
  /** Deterministic: a virtual clock moved by `advance`, a fixed seed, pixel ratio 1, no grain, the drawing kept. */
  test?: boolean;
  /** In the extension's panel (its memory budget, its quality); on a phone. */
  panel?: boolean;
  mobile?: boolean;
  /** « Reduce motion » (the host reads it: `lib/motion.ts` in the studio, the media query in the reader). */
  reducedMotion?: boolean;
  /** The arrival animation (false: the book is there at once, the studio's reopening). */
  arrival?: boolean;
  /** The position shown after the arrival (default: the presentation's, or an address `#page-N`'s). */
  start?: number;
  quality?: Quality;
  seed?: number;
}

export type EngineEvent =
  /** The spread shown changed (it changes when a turning leaf passes its half). */
  | { type: 'spread'; position: number; label: string }
  /** The pictures the arrival waits for: their share decoded. */
  | { type: 'loading'; progress: number }
  | { type: 'arrived' }
  /** A leaf starts turning, passes its half, lands, or comes back (the sounds of the pages). */
  | { type: 'turn'; leaf: number; dir: 1 | -1 }
  | { type: 'half'; leaf: number; dir: 1 | -1 }
  | { type: 'land'; leaf: number; dir: 1 | -1 }
  | { type: 'back'; leaf: number; dir: 1 | -1 }
  | { type: 'quality'; level: Quality }
  /** The page slots heard changed (the book's sounds): a spread's pages, a portrait page once looked at, a cover. */
  | { type: 'place'; slots: number[] }
  /** Test mode: the clock moved (the audio's virtual clock follows it). */
  | { type: 'time'; now: number }
  /** The rendering paused or resumed: the sound fades out or in over `fadeMs`. */
  | { type: 'pause'; fadeMs: number }
  | { type: 'resume'; fadeMs: number }
  | { type: 'contextlost' }
  | { type: 'contextrestored' }
  /** The context did not come back in 5 s: the host shows the 2D reader and says why. */
  | { type: 'fallback' };

/** A rectangle of the canvas, CSS pixels. */
export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EngineState {
  /** The book's binding (a soft cover: its covers curl, no spine). */
  binding: EngineBinding;
  /** Leaves on the left at rest; the spread shown; the cover it is closed on. */
  left: number;
  position: number;
  closed: 'front' | 'back' | null;
  label: string;
  /** Leaves in motion (a corner lifted under the mouse not counted). */
  turning: number;
  /** The leaf turning last (held or not): its progress, 0 → 1; null when none. */
  turn: { progress: number; held: boolean } | null;
  arrived: boolean;
  zoom: number;
  portrait: boolean;
  focus: 'left' | 'right';
  rotation: { yaw: number; pitch: number };
  quality: Quality;
  textureBytes: number;
  /** The full pictures' share of their own definition (below 1: the budget cannot hold one turn's at it). */
  textureScale: number;
  textures: Record<string, Level>;
  /** Each texture's identity on the GPU: a texture sent again (a reload) gets another. */
  textureIds: Record<string, number>;
  /** Nothing moves and every picture planned is on the GPU. */
  idle: boolean;
  /** The two pages' proxies on screen (null where there is none). */
  pages: { left: ScreenRect | null; right: ScreenRect | null };
  background: Background['kind'];
}

/** A point given to the test API: canvas CSS pixels, or a point of a page (u from the binding, v from its bottom). */
export type TestPoint = { x: number; y: number } | { side: 'left' | 'right'; u: number; v: number };

export interface TestApi {
  advance(ms: number): void;
  goToSpread(position: number): void;
  simulateDrag(from: TestPoint, to: TestPoint, steps?: number, release?: boolean): void;
  setZoom(zoom: number, point?: TestPoint): void;
  /** Another background behind the book (the scenes of the three backgrounds). */
  setBackground(background: Background): void;
  getState(): EngineState;
  whenIdle(): Promise<void>;
  /** The book's audio as it is now (its virtual mixer's gains): null without an audio attached. */
  getAudio(): AudioSnapshot | null;
}
