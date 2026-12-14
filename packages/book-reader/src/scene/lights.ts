// The light (spec § 4.3, T-016): an environment (three's `RoomEnvironment`, prefiltered once: soft light and the
// cover's reflections, which sweep across it as it turns), a key light (azimuth and elevation of the preset, from the
// reader's side) and a rim light from behind. No shadow map: the ground's shadow and the pages' are drawn by shaders.
import { DirectionalLight, Group, PMREMGenerator, type Scene, type Texture, type WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { RenderPreset } from '@slopesque/book';
import { deg } from '../math.js';

export interface Lights {
  group: Group;
  key: DirectionalLight;
  rim: DirectionalLight;
  env: Texture | null;
}

export function createLights(): Lights {
  const group = new Group();
  const key = new DirectionalLight(0xfff6ea, 1);
  const rim = new DirectionalLight(0xdfe8ff, 0.3);
  group.add(key, key.target, rim, rim.target);
  return { group, key, rim, env: null };
}

/** The environment, prefiltered on this renderer (again after a lost context). */
export function prepareEnvironment(l: Lights, renderer: WebGLRenderer, scene: Scene): void {
  l.env?.dispose();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  l.env = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environment = l.env;
}

/** The lights of the preset; azimuth 0 is the reader's side (−y), negative toward the left. */
export function tuneLights(l: Lights, scene: Scene, p: RenderPreset['lights']): void {
  scene.environmentIntensity = p.envIntensity;
  const az = deg(p.key.azimuthDeg);
  const el = deg(p.key.elevationDeg);
  l.key.intensity = p.key.intensity;
  l.key.position.set(Math.sin(az) * Math.cos(el) * 100, -Math.cos(az) * Math.cos(el) * 100, Math.sin(el) * 100);
  l.rim.intensity = p.rim;
  l.rim.position.set(30, 100, 40);
}

export function disposeLights(l: Lights): void {
  l.env?.dispose();
  l.key.dispose();
  l.rim.dispose();
}
