// The book's textures put on its materials: a sheet shows two pages (recto `map`, verso `uBack`), a board its cover's
// surface, an endpaper its paper, the spine its strip. A texture not there yet is replaced by a plain one (paper, the
// cover's colour) so that no material changes its program when the picture arrives.
import { DataTexture, RGBAFormat, SRGBColorSpace, type Texture } from 'three';
import { coverBackSlot, coverFrontSlot } from '../book/layout.js';
import type { BookMeshes } from '../scene/book-mesh.js';
import { pageKey, type TextureKey } from '../textures/lod.js';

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
  set(b.front.board.material, get(pageKey(coverFrontSlot)) ?? p.cover);
  set(b.back.board.material, get(pageKey(coverBackSlot(d))) ?? p.cover);
  set(b.front.endpaper.material, get('endpaper-front') ?? p.endpaper);
  set(b.back.endpaper.material, get('endpaper-back') ?? p.endpaper);
  set(b.spine.material, get('spine') ?? p.cover);
}
