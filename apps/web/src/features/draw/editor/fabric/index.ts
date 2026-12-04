// The Fabric adapter (design.md § 4, § 6): the one folder that imports `fabric`. An editor makes one kit at its mount:
// its renderer, and a new engine each time its canvas mounts (StrictMode mounts twice), sharing one cache of
// decoded pictures.
import type { DrawEngine, DrawRenderer } from '../engine/types';
import { FabricEngine } from './FabricEngine';
import { ImageCache } from './images';
import { FabricRenderer } from './renderer';

export interface FabricKit {
  renderer: DrawRenderer;
  engine(): DrawEngine;
}

export function createFabric(): FabricKit {
  const images = new ImageCache();
  return { renderer: new FabricRenderer(images), engine: () => new FabricEngine(images) };
}
