// The book's objects (spec § 4.2.2, T-006), and them only: its covers — a hard cover's two boards (rounded, the cover
// wrapped over their edges, an endpaper glued inside) and the spine joining them, or a soft cover's two leaves (the
// sheets' plane, curled like them, in their finish) and a perfect bound one's flat spine or a stapled one's fold
// (scene/fold.ts) —, the sheets (one plane shared, curled by each material), the two blocks of pages, a stapled
// book's staples (scene/staples.ts). The contact shadow lies outside, on the ground
// (scene/contact-shadow.ts). `poseBook` places them for the leaves' state (scene/book-pose.ts).
import {
  BoxGeometry,
  BufferGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  type IUniform,
  type MeshPhysicalMaterial,
  type Texture,
} from 'three';
import type { RenderPreset } from '@slopesque/book';
import type { BookDims } from '../book/layout.js';
import type { EngineBinding } from '../book/source.js';
import { boardGeometry } from './board-geometry.js';
import { foldMesh, type FoldMesh } from './fold.js';
import { stripGeometry } from './strip.js';
import {
  blockMaterial,
  coverMaterial,
  grainTexture,
  paperMaterial,
  tuneCover,
  tuneFinish,
  type BlockUniforms,
  type MphStandard,
} from './materials.js';
import type { SharedUniforms } from './shaders.js';
import {
  sheetMaterial,
  softCoverMaterial,
  tuneSheet,
  tuneSoftCover,
  type LeafMaterial,
  type SheetMaterial,
  type SoftCoverMaterial,
  type SoftFinishName,
} from './sheet-material.js';
import { buildStaples, disposeStaples, tuneStaples, type StapleMeshes } from './staples.js';
import { BLOCK_COLUMNS, blockColumnAt } from '../turns/block-top.js';

export interface BoardParts {
  /** Turns about the binding (rotation.y = −angle), placed at the pivot. */
  hinge: Group;
  board: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  endpaper: Mesh<PlaneGeometry, MphStandard<{ uDim: IUniform<number> }>>;
}

export type SheetMesh = Mesh<PlaneGeometry, SheetMaterial>;
export type SoftCoverMesh = Mesh<PlaneGeometry, SoftCoverMaterial>;
/** A leaf that curls: a sheet, or a soft cover. */
export type LeafMesh = Mesh<PlaneGeometry, LeafMaterial>;

export type SpineMesh = Mesh<BufferGeometry, MeshPhysicalMaterial>;
export type BlockMesh = Mesh<BufferGeometry, MphStandard<BlockUniforms>>;

/** The covers: a hard cover's boards and spine, or a soft cover's two leaves in their finish (perfect bound: and its
 *  flat spine; stapled: its fold, in the same finish). */
export type Covers =
  | { kind: 'boards'; front: BoardParts; back: BoardParts; spine: SpineMesh }
  | {
      kind: 'soft';
      finish: SoftFinishName;
      front: SoftCoverMesh;
      back: SoftCoverMesh;
      spine: SpineMesh | null;
      fold: FoldMesh | null;
    };

export interface BookMeshes {
  /** Moved and turned as a whole (arrival, rotation of the closed book), about `content`'s pivot. */
  root: Group;
  content: Group;
  covers: Covers;
  blocks: { left: BlockMesh; right: BlockMesh };
  sheets: SheetMesh[];
  /** A stapled book's staples (none for another binding). */
  staples: StapleMeshes | null;
  sheetGeometry: PlaneGeometry;
  grain: Texture;
  dims: BookDims;
}

/** A block's box, x ∈ [0, 1] from the binding, y centred, z ∈ [0, 1]; its columns closer near the binding, where its
 *  top dips into the gutter. */
function blockGeometry(): BufferGeometry {
  const g = new BoxGeometry(1, 1, 1, BLOCK_COLUMNS, 1, 1);
  g.translate(0.5, 0, 0.5);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setX(i, blockColumnAt(pos.getX(i) * BLOCK_COLUMNS));
  return g;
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
function spineMesh(shared: SharedUniforms, preset: RenderPreset, grain: Texture): SpineMesh {
  return new Mesh(stripGeometry(), coverMaterial(shared, preset, grain, -10));
}

/** A soft cover's leaf on the sheets' plane: the front cover's outside is its recto, the back cover's its verso. */
function softCover(
  d: BookDims,
  shared: SharedUniforms,
  preset: RenderPreset,
  geometry: PlaneGeometry,
  finish: SoftFinishName,
  outer: 1 | -1,
  grain: Texture,
): SoftCoverMesh {
  const m = new Mesh(geometry, softCoverMaterial(shared, preset, [d.W, d.H], finish, outer, grain));
  m.position.y = -d.H / 2;
  m.frustumCulled = false;
  return m;
}

function coversOf(
  d: BookDims,
  binding: EngineBinding,
  shared: SharedUniforms,
  preset: RenderPreset,
  geometry: PlaneGeometry,
  grain: Texture,
): Covers {
  if (binding.kind !== 'hardcover') {
    const f = binding.finish;
    const front = softCover(d, shared, preset, geometry, f, 1, grain);
    const back = softCover(d, shared, preset, geometry, f, -1, grain);
    const spine = d.spined ? spineMesh(shared, preset, grain) : null;
    if (spine) tuneFinish(spine.material, preset.softCover[f]);
    const fold = d.stapled ? foldMesh(shared, preset, f, grain) : null;
    return { kind: 'soft', finish: f, front, back, spine, fold };
  }
  const front = board(d, shared, preset, grain, false);
  const back = board(d, shared, preset, grain, true);
  return { kind: 'boards', front, back, spine: spineMesh(shared, preset, grain) };
}

/** The covers' objects (a board with its endpaper, the spine; a soft cover's leaf, its spine or its fold). */
const coverObjects = (c: Covers) =>
  c.kind === 'soft'
    ? [c.front, c.back, ...(c.spine ? [c.spine] : []), ...(c.fold ? [c.fold] : [])]
    : [c.front.hinge, c.back.hinge, c.spine];

/** The leaves that curl, by leaf: the sheets (leaves 1…n) and a soft cover's (0 and n + 1). */
export function curledLeaves(b: BookMeshes): [number, LeafMesh][] {
  const sheets = b.sheets.map((m, i): [number, LeafMesh] => [i + 1, m]);
  const c = b.covers;
  return c.kind === 'soft' ? [[0, c.front], ...sheets, [b.dims.leaves - 1, c.back]] : sheets;
}

export function buildBook(
  d: BookDims,
  binding: EngineBinding,
  shared: SharedUniforms,
  preset: RenderPreset,
  segments: [number, number],
): BookMeshes {
  const grain = grainTexture();
  const root = new Group();
  const content = new Group();
  root.add(content);
  const left = new Mesh(blockGeometry(), blockMaterial(shared, preset.materials.edges.roughness, d.ts));
  const right = new Mesh(blockGeometry(), blockMaterial(shared, preset.materials.edges.roughness, d.ts));
  left.scale.x = -1;
  const geometry = sheetGeometry(d, segments);
  const sheets = Array.from({ length: d.sheets }, () => {
    const m: SheetMesh = new Mesh(geometry, sheetMaterial(shared, preset, [d.W, d.H]));
    m.position.y = -d.H / 2;
    m.frustumCulled = false;
    return m;
  });
  const covers = coversOf(d, binding, shared, preset, geometry, grain);
  content.add(...coverObjects(covers), left, right, ...sheets);
  const staples = d.stapled ? buildStaples(d, shared, preset) : null;
  if (staples) content.add(staples.root);
  return {
    root,
    content,
    covers,
    blocks: { left, right },
    sheets,
    staples,
    sheetGeometry: geometry,
    grain,
    dims: d,
  };
}

/** The leaves that curl drawn with a new grid (a change of quality). */
export function regrid(b: BookMeshes, segments: [number, number]): void {
  const next = sheetGeometry(b.dims, segments);
  for (const [, m] of curledLeaves(b)) m.geometry = next;
  b.sheetGeometry.dispose();
  b.sheetGeometry = next;
}

/** The materials' values set from the preset again (the lab tunes them live). */
export function tuneBook(b: BookMeshes, preset: RenderPreset): void {
  for (const s of b.sheets) tuneSheet(s.material, preset);
  const c = b.covers;
  if (c.kind === 'soft') {
    for (const m of [c.front, c.back]) tuneSoftCover(m.material, preset, c.finish);
    for (const m of [c.spine, c.fold]) if (m) tuneFinish(m.material, preset.softCover[c.finish]);
  } else for (const m of [c.front.board, c.back.board, c.spine]) tuneCover(m.material, preset);
  if (b.staples) tuneStaples(b.staples, b.dims, preset);
}

/** Everything the book holds on the GPU, but the pictures (the texture store owns them). */
export function disposeBook(b: BookMeshes): void {
  b.sheetGeometry.dispose();
  b.grain.dispose();
  const c = b.covers;
  if (c.kind === 'soft') {
    for (const m of [c.front, c.back]) m.material.dispose();
    for (const m of [c.spine, c.fold]) {
      m?.geometry.dispose();
      m?.material.dispose();
    }
  } else {
    for (const p of [c.front, c.back]) {
      p.board.geometry.dispose();
      p.board.material.dispose();
      p.endpaper.geometry.dispose();
      p.endpaper.material.dispose();
    }
    c.spine.geometry.dispose();
    c.spine.material.dispose();
  }
  for (const m of [b.blocks.left, b.blocks.right]) {
    m.geometry.dispose();
    m.material.dispose();
  }
  for (const s of b.sheets) s.material.dispose();
  if (b.staples) disposeStaples(b.staples);
}
