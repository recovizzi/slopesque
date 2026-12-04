// The Fabric adapter (design.md § 4, § 6): the one folder that imports `fabric`. An editor makes one kit at its mount:
// its renderer, and a new engine each time its canvas mounts (StrictMode mounts twice), sharing one cache of
// decoded pictures.
import { config } from 'fabric';
import type { DrawEngine, DrawRenderer } from '../engine/types';
import { FabricEngine } from './FabricEngine';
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
  return { renderer: new FabricRenderer(images), engine: () => new FabricEngine(images) };
}
