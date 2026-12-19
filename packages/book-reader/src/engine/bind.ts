// The book's textures put on its materials: a sheet shows two pages (recto `map`, verso `uBack`), a board its cover's
// surface, an endpaper its paper, the spine its strip; a soft cover's leaf its outside and its inside — the front
// cover: the cover then the front endpaper; the back cover: the back endpaper then the cover; each inside an
// endpaper over the whole leaf, edge to edge (no turn-in) — and a perfect bound one's spine its strip, a stapled
// one's fold the two covers' pictures (each half its cover's edge). A texture not there yet is replaced by a plain one
// (paper, the cover's colour) so that no material changes its program when the picture arrives.
import { DataTexture, RGBAFormat, SRGBColorSpace, type Texture } from 'three';
import { coverBackSlot, coverFrontSlot } from '../book/layout.js';
import type { BookMeshes } from '../scene/book-mesh.js';
import { pageKey, type TextureKey } from '../textures/keys.js';

/** A one-pixel texture of a colour (sRGB bytes). */
function plain(r: number, g: number, b: number): DataTexture {
  const t = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, RGBAFormat);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export interface Placeholders {
  paper: DataTexture;
  cover: DataTexture;
  endpaper: DataTexture;
}

export const placeholders = (): Placeholders => ({
  paper: plain(250, 247, 240),
  cover: plain(214, 206, 192),
  endpaper: plain(238, 230, 214),
});

export function disposePlaceholders(p: Placeholders): void {
  p.paper.dispose();
  p.cover.dispose();
  p.endpaper.dispose();
}

const set = (m: { map: Texture | null }, t: Texture) => {
  if (m.map !== t) m.map = t;
};

/** Every material given its texture (or its placeholder). */
export function bindTextures(b: BookMeshes, get: (key: TextureKey) => Texture | null, p: Placeholders): void {
  const d = b.dims;
  b.sheets.forEach((mesh, i) => {
    set(mesh.material, get(pageKey(2 * i + 1)) ?? p.paper);
    mesh.material.mph.uBack.value = get(pageKey(2 * i + 2)) ?? p.paper;
  });
  const front = get(pageKey(coverFrontSlot)) ?? p.cover;
  const back = get(pageKey(coverBackSlot(d))) ?? p.cover;
  const inFront = get('endpaper-front') ?? p.endpaper;
  const inBack = get('endpaper-back') ?? p.endpaper;
  const c = b.covers;
  if (c.kind === 'soft') {
    set(c.front.material, front);
    c.front.material.mph.uBack.value = inFront;
    set(c.back.material, inBack);
    c.back.material.mph.uBack.value = back;
    if (c.spine) set(c.spine.material, get('spine') ?? p.cover);
    if (c.fold) {
      set(c.fold.material, front);
      c.fold.material.mph.uFoldBack.value = back;
    }
    return;
  }
  set(c.front.board.material, front);
  set(c.back.board.material, back);
  set(c.front.endpaper.material, inFront);
  set(c.back.endpaper.material, inBack);
  set(c.spine.material, get('spine') ?? p.cover);
}
