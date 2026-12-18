// The test API (spec « Mode test déterministe et API de test », T-110, T-111): in test mode only, on
// `window.__MPH_TEST__`. The clock is the test's: `advance` moves it in steps of 1/60 s and draws once; `whenIdle`
// moves it until nothing moves and every planned picture is on the GPU.
import type { Background } from '@slopesque/book';
import { Vector3 } from 'three';
import { leafSize, spreadView } from '../book/layout.js';
import { proxies } from './picking.js';
import { turnProgress } from '../turns/flipper.js';
import type { Hit } from '../interaction/interaction-machine.js';
import type { AudioSnapshot } from '../audio/types.js';
import type { EngineCore } from './core.js';
import type { EngineState, ScreenRect, TestApi, TestPoint } from './types.js';

/** The engine as the test API and the lab's checks drive it: its core, and what `BookEngine` adds (the engine
 *  imports this file: it is not imported back). */
export type TestedEngine = EngineCore & {
  audioProbe: (() => AudioSnapshot) | null;
  readonly backgroundKind: Background['kind'];
  readonly clock: number;
  goTo(position: number): void;
  zoomTo(zoom: number, at: { x: number; y: number } | null): void;
  hit(x: number, y: number): Hit;
};

const STEP_MS = 1000 / 60;
const MAX_IDLE_STEPS = 60 * 30;

declare global {
  interface Window {
    __MPH_TEST__?: TestApi;
  }
}

/** A point of the book's frame on the canvas (CSS pixels). */
export function screenOf(e: TestedEngine, x: number, y: number, z: number): { x: number; y: number } {
  const v = new Vector3(x, y, z).applyMatrix4(e.meshes.content.matrixWorld).project(e.stage.camera);
  const s = e.stage.size;
  return { x: ((v.x + 1) / 2) * s.w, y: ((1 - v.y) / 2) * s.h };
}

function rectOf(e: TestedEngine, p: { x0: number; x1: number; y0: number; y1: number; z: number }): ScreenRect {
  const a = screenOf(e, p.x0, p.y1, p.z);
  const b = screenOf(e, p.x1, p.y0, p.z);
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}

/** A test's point on the canvas (CSS pixels): as it is, or a point of a page of the spread shown. */
export function screenPoint(e: TestedEngine, p: TestPoint): { x: number; y: number } {
  if ('x' in p) return p;
  const proxy = proxies(e.dims, e.reading.flipper.left).find(q => q.side === p.side);
  if (!proxy) throw new Error(`Pas de page ${p.side} ici`);
  const { w, h } = leafSize(e.dims, proxy.leaf);
  const dir = p.side === 'right' ? 1 : -1;
  return screenOf(e, dir * p.u * w, p.v * h - h / 2, proxy.z);
}

export function engineState(e: TestedEngine): EngineState {
  const r = e.reading;
  const rects = Object.fromEntries(proxies(e.dims, r.flipper.left).map(p => [p.side, rectOf(e, p)]));
  const lead = [...r.flipper.turns].reverse().find(t => t.motion.kind !== 'peel');
  return {
    binding: e.book.binding,
    left: r.flipper.left,
    position: r.position,
    closed: spreadView(e.dims, r.flipper.left).closed,
    label: e.label(),
    turning: r.flipper.turns.filter(t => t.motion.kind !== 'peel').length,
    turn: lead ? { progress: turnProgress(lead), held: lead.motion.kind === 'drag' } : null,
    arrived: r.arrived,
    zoom: r.zoom.zoom,
    portrait: r.portrait,
    focus: r.focus,
    rotation: { yaw: r.rotation.yaw, pitch: r.rotation.pitch },
    quality: e.quality,
    textureBytes: e.store.bytes(),
    textureScale: e.pictures.fullScale,
    textures: e.store.levels(),
    textureIds: e.store.ids(),
    idle: !e.busy() && !e.store.pending(),
    pages: { left: rects.left ?? null, right: rects.right ?? null },
    background: e.backgroundKind,
  };
}

export function testApi(e: TestedEngine): TestApi {
  const advance = (ms: number) => {
    for (let left = ms; left > 1e-9; left -= STEP_MS) e.tick(Math.min(STEP_MS, left));
    e.uploads();
    e.draw();
  };
  const settleTextures = async () => {
    for (let i = 0; i < 400 && e.store.pending(); i++) {
      await new Promise(r => setTimeout(r, 10));
      e.uploads();
    }
  };
  return {
    advance,
    goToSpread(position) {
      e.goTo(position);
      e.tick(0);
      e.draw();
    },
    simulateDrag(from, to, steps = 10, release = true) {
      const a = screenPoint(e, from);
      const b = screenPoint(e, to);
      const t = () => e.clock;
      e.send({ type: 'down', id: 1, pointer: 'mouse', x: a.x, y: a.y, t: t(), hit: e.hit(a.x, a.y) });
      for (let i = 1; i <= steps; i++) {
        advance(STEP_MS);
        const x = a.x + ((b.x - a.x) * i) / steps;
        const y = a.y + ((b.y - a.y) * i) / steps;
        e.send({ type: 'move', id: 1, x, y, t: t(), hit: e.hit(x, y), buttons: true });
      }
      if (release) e.send({ type: 'up', id: 1, x: b.x, y: b.y, t: t() });
      advance(0);
    },
    setZoom(zoom, point) {
      const p = point ? screenPoint(e, point) : null;
      e.zoomTo(zoom, p);
      advance(0);
    },
    setBackground(background) {
      e.setBackground(background);
      advance(0);
    },
    getState: () => engineState(e),
    getAudio: () => e.audioProbe?.() ?? null,
    async whenIdle() {
      await settleTextures();
      for (let i = 0; i < MAX_IDLE_STEPS && (e.busy() || e.store.pending()); i++) {
        e.tick(STEP_MS);
        await settleTextures();
      }
      e.uploads();
      e.draw();
    },
  };
}
