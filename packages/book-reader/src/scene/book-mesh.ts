// The book's objects (spec § 4.2.2, T-006), and them only: the two boards (rounded, the cover wrapped over their
// edges, an endpaper glued inside), the spine joining them, the sheets (one plane shared, curled by each material),
// the two blocks of pages. The contact shadow lies outside, on the ground (scene/contact-shadow.ts). `poseBook`
// places them for the leaves' state (scene/book-pose.ts).
import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  type IUniform,
  type MeshPhysicalMaterial,
  type MeshStandardMaterial,
  type Texture,
} from 'three';
import type { RenderPreset } from '@slopesque/book';
import type { BookDims } from '../book/layout.js';
import { boardGeometry } from './board-geometry.js';
import {
  blockMaterial,
  coverMaterial,
  grainTexture,
  paperMaterial,
  sheetMaterial,
  type MphMaterial,
  type SheetUniforms,
} from './materials.js';
import type { SharedUniforms } from './shaders.js';

export const SPINE_STEPS = 12;

export interface BoardParts {
  /** Turns about the binding (rotation.y = −angle), placed at the pivot. */
  hinge: Group;
  board: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  endpaper: Mesh<PlaneGeometry, MphMaterial<{ uDim: IUniform<number> }>>;
}

export type SheetMesh = Mesh<PlaneGeometry, MphMaterial<SheetUniforms>>;

export interface BookMeshes {
  /** Moved and turned as a whole (arrival, rotation of the closed book), about `content`'s pivot. */
  root: Group;
  content: Group;
  front: BoardParts;
  back: BoardParts;
  spine: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  blocks: { left: Mesh<BoxGeometry, MeshStandardMaterial>; right: Mesh<BoxGeometry, MeshStandardMaterial> };
  sheets: SheetMesh[];
  sheetGeometry: PlaneGeometry;
  grain: Texture;
  dims: BookDims;
}

/** A sheet's plane, its corner on the binding's bottom: x ∈ [0, W], y ∈ [0, H] (the curl's frame). */
export function sheetGeometry(d: BookDims, segments: [number, number]): PlaneGeometry {
  const g = new PlaneGeometry(d.W, d.H, segments[0], segments[1]);
  g.translate(d.W / 2, d.H / 2, 0);
  return g;
}

function board(d: BookDims, shared: SharedUniforms, preset: RenderPreset, grain: Texture, back: boolean): BoardParts {
  const geometry = boardGeometry(d, {
    faceW: d.boardW,
    faceH: d.boardH,
    wrap: d.wrap,
    edge: d.wrapEdge,
    back,
  });
  const mesh = new Mesh(geometry, coverMaterial(shared, preset, grain, d.hinge));
  // the back board's outer face looks down while it lies on the right
  if (back) mesh.scale.z = -1;
  const band = Math.max(0.05, d.wrap - d.wrapEdge);
  const re = Math.min(d.tc / 2, 0.08);
  const w = d.boardW - re - band;
  const h = d.boardH - 2 * (re + band);
  const endpaper = new Mesh(new PlaneGeometry(w, h), paperMaterial(shared, preset.materials.edges.roughness, true));
  endpaper.position.set(w / 2, 0, -0.004);
  endpaper.rotation.y = Math.PI;
  if (back) endpaper.scale.x = -1;
  mesh.add(endpaper);
  const hinge = new Group();
  hinge.add(mesh);
  return { hinge, board: mesh, endpaper };
}

/** The spine: a strip between the boards' edges, bowed outward; its points are set by the pose. */
function spineMesh(
  d: BookDims,
  shared: SharedUniforms,
  preset: RenderPreset,
  grain: Texture,
): Mesh<BufferGeometry, MeshPhysicalMaterial> {
  const g = new BufferGeometry();
  const n = (SPINE_STEPS + 1) * 2;
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(n * 3), 3));
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= SPINE_STEPS; i++) uv.push(i / SPINE_STEPS, 0, i / SPINE_STEPS, 1);
  for (let i = 0; i < SPINE_STEPS; i++) {
    const a = 2 * i;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const m = coverMaterial(shared, preset, grain, -10);
  return new Mesh(g, m);
}

export function buildBook(
  d: BookDims,
  shared: SharedUniforms,
  preset: RenderPreset,
  segments: [number, number],
): BookMeshes {
  const grain = grainTexture();
  const root = new Group();
  const content = new Group();
  root.add(content);
  const front = board(d, shared, preset, grain, false);
  const back = board(d, shared, preset, grain, true);
  const spine = spineMesh(d, shared, preset, grain);
  const box = () => {
    const g = new BoxGeometry(1, 1, 1);
    g.translate(0.5, 0, 0.5);
    return g;
  };
  const left = new Mesh(box(), blockMaterial(shared, preset.materials.edges.roughness, d.ts));
  const right = new Mesh(box(), blockMaterial(shared, preset.materials.edges.roughness, d.ts));
  left.scale.x = -1;
  const geometry = sheetGeometry(d, segments);
  const sheets = Array.from({ length: d.sheets }, () => {
    const m: SheetMesh = new Mesh(geometry, sheetMaterial(shared, preset, [d.W, d.H]));
    m.position.y = -d.H / 2;
    m.frustumCulled = false;
    return m;
  });
  content.add(front.hinge, back.hinge, spine, left, right, ...sheets);
  return {
    root,
    content,
    front,
    back,
    spine,
    blocks: { left, right },
    sheets,
    sheetGeometry: geometry,
    grain,
    dims: d,
  };
}

/** The sheets drawn with a new grid (a change of quality). */
export function regrid(b: BookMeshes, segments: [number, number]): void {
  const next = sheetGeometry(b.dims, segments);
  for (const s of b.sheets) s.geometry = next;
  b.sheetGeometry.dispose();
  b.sheetGeometry = next;
}

/** Everything the book holds on the GPU, but the pictures (the texture store owns them). */
export function disposeBook(b: BookMeshes): void {
  b.sheetGeometry.dispose();
  b.grain.dispose();
  for (const p of [b.front, b.back]) {
    p.board.geometry.dispose();
    p.board.material.dispose();
    p.endpaper.geometry.dispose();
    p.endpaper.material.dispose();
  }
  b.spine.geometry.dispose();
  b.spine.material.dispose();
  for (const m of [b.blocks.left, b.blocks.right]) {
    m.geometry.dispose();
    m.material.dispose();
  }
  for (const s of b.sheets) s.material.dispose();
}
