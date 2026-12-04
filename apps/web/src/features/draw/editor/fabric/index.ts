// The Fabric adapter (design.md § 4, § 6): the one folder that imports `fabric`. An editor makes one kit at its mount:
// its renderer, and a new engine each time its canvas mounts (StrictMode mounts twice), sharing one cache of
// decoded pictures and one of an animation's cells (its source pictures, its composed cells: closed with the
// renderer, when the editor — the project — closes).
import { config } from 'fabric';
import { FrameSources } from '../anim/sources';
import type { DrawEngine, DrawRenderer } from '../engine/types';
import { FabricEngine } from './FabricEngine';
import { CellCache } from './frames';
import { ImageCache } from './images';
import { FabricRenderer } from './renderer';

export interface FabricKit {
  renderer: DrawRenderer;
  engine(): DrawEngine;
}

/** A masked layer is painted in memory first (mask.ts): up to a 4096 px square, so an export of 2048 px is sharp. */
const CACHE_PIXELS = 4096 * 4096;

export function createFabric(): FabricKit {
  config.configure({ perfLimitSizeTotal: CACHE_PIXELS });
  const images = new ImageCache();
  const cells = new CellCache(new FrameSources());
  return { renderer: new FabricRenderer(images, cells), engine: () => new FabricEngine(images, cells) };
}
