// Every material of the book patched on three's own shader source, as `onBeforeCompile` patches it when it compiles:
// each anchor found (a chunk three renamed throws), and the patched sources unchanged — their fingerprints kept in the
// snapshot (a change of a patch, or of three, shows here first).
import {
  DataTexture,
  ShaderLib,
  type Material,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { stapledDims } from '../test-support.js';
import { foldMesh } from './fold.js';
import { blockMaterial, coverMaterial, MphStandard, paperMaterial, patchMaterial } from './materials.js';
import { sharedUniforms } from './shaders.js';
import { sheetMaterial, softCoverMaterial } from './sheet-material.js';
import { buildStaples } from './staples.js';

const shared = sharedUniforms();
const grain = new DataTexture();
const size: [number, number] = [21, 25];

const MATERIALS: Record<string, () => Material> = {
  cover: () => coverMaterial(shared, DEFAULT_PRESET, grain, 0.7),
  paper: () => paperMaterial(shared, 0.9, false),
  'paper receiving': () => paperMaterial(shared, 0.9, true),
  block: () => blockMaterial(shared, 0.9, 0.01),
  sheet: () => sheetMaterial(shared, DEFAULT_PRESET, size),
  'soft cover': () => softCoverMaterial(shared, DEFAULT_PRESET, size, 'print', 1, grain),
  fold: () => foldMesh(shared, DEFAULT_PRESET, 'paper', grain).material,
  staple: () => buildStaples(stapledDims(6), shared, DEFAULT_PRESET).metal,
};

/** A material's shaders as it patches them on three's source. */
function patched(m: Material) {
  const lib = m.type === 'MeshPhysicalMaterial' ? ShaderLib.physical : ShaderLib.standard;
  const shader = {
    uniforms: {},
    vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader,
  } as WebGLProgramParametersWithUniforms;
  m.onBeforeCompile(shader, {} as WebGLRenderer);
  return shader;
}

/** A source's length and the start of its SHA-256. */
async function fingerprint(s: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return `${s.length}:${[...hash.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('')}`;
}

describe('the materials’ patches', () => {
  for (const [name, make] of Object.entries(MATERIALS))
    it(`${name}: patched on three’s source, unchanged`, async () => {
      const m = make();
      const s = patched(m);
      expect({
        key: m.customProgramCacheKey(),
        uniforms: Object.keys(s.uniforms).sort(),
        vertex: await fingerprint(s.vertexShader),
        fragment: await fingerprint(s.fragmentShader),
      }).toMatchSnapshot();
    });

  it('a chunk three no longer has throws as the material compiles (the patch never vanishes silently)', () => {
    const m = new MphStandard({}, {});
    patchMaterial(m, shared, { key: 'mph-test', fragment: { renamed_chunk: '' } });
    expect(() => patched(m)).toThrow(/renamed_chunk/);
  });
});
