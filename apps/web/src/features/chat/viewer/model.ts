// The image viewer's logic, pure (openspec: add-image-viewer): which picture a message shows in it, the largest box it
// may take (the area minus the info box's and the controls' margins) and where it rests in it (a small picture
// enlarged to a minimum), where the controls go (the ✕ and the actions at the corners of a landscape reference box, the
// pills in a column on the left edge: never from the picture), its view — zoom (relative to its rest size, never
// below), pan (bounded: inside the area while smaller, covering it once larger), quarter turns (cumulated: never back
// across a full turn) and a free angle —, the zoom around a point, « couvrir », a corner dragged round its centre
// (turning and zooming), the canvas of a copy turned by any angle, the server's addresses (download, large version),
// the download's choices and file name. In the area's pixels, y down.
import { LIMITS, type MessageView } from '@slopesque/shared';
import { docPicture } from '../../richtext/viewer-picture';

export interface Size {
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}

/** What the viewer shows: the picture's message and which of its pictures (its own, or its link's preview). */
/** Its picture: the message's own, its link preview's, or the n-th media of its Texte riche document (`doc:n`). */
export type ViewerPart = 'media' | 'preview' | `doc:${number}`;

/** The space kept around the largest box: above (the ✕, the info box), below (the controls, the reply bar), at the
 *  sides (the pills' column on the left: 8 px, 38 px of pill, 8 px; the same on the right, to keep the box centred). */
export const MARGIN = { top: 56, bottom: 128, side: 56 };
/** A small picture opens enlarged until its long side is this share of the largest box's short side (never beyond the
 *  box): half — about 195 px in the usual panel, readable, at most ×3 for the usual small pictures. */
export const MIN_SHARE = 0.5;
const GAP = 8,
  BUTTON = 32,
  /** A pill of three buttons (zoom, rotation), tall when vertical: three 32 px buttons, 2 px apart, 2 px inside, its
   *  1 px border. */
  PILL = 3 * BUTTON + 2 * 2 + 2 * 2 + 2,
  /** Between the controls (the gap, --space-3). */
  SPACE = 6;
/** The pills' column: the two pills one above the other. */
export const COLUMN = 2 * PILL + SPACE;
/** The actions' row: four round buttons (« Modifier dans Dessin », copy, download, open). */
export const ACTIONS = 4 * BUTTON + 3 * SPACE;
/** The reference box's proportions (width / height): 3:2, the usual photo's. Landscape, so that the ✕ and the actions
 *  sit the same for a portrait picture as for a landscape one; 3:2 rather than 16:9 because it stays narrower than the
 *  usual panel's box (about 1.7), keeping the corners — the ✕, the actions — well inside it, away from the pills'
 *  column, in a narrow window too. */
export const REFERENCE_RATIO = 3 / 2;
/** The most the picture is zoomed (relative to its rest size), unless « couvrir » needs more. */
export const MAX_ZOOM = 8;
/** One step of the zoom buttons and keys. */
export const STEP = 1.25;

/** The view: zoom (≥ 1: the rest size), the centre's offset from its rest place, quarter turns (cumulated: 4 is a full
 *  turn right, never brought back to 0), a free angle (°). */
export interface View {
  scale: number;
  x: number;
  y: number;
  quarter: number;
  free: number;
}
export const START: View = { scale: 1, x: 0, y: 0, quarter: 0, free: 0 };

/** The picture at rest: its element's size (not turned) and its centre in the area. */
export interface Fit {
  w: number;
  h: number;
  cx: number;
  cy: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const angleOf = (v: View) => v.quarter * 90 + v.free;

/** The picture of a message the viewer shows: its address in the chat and its large one (`MediaView.full`; the chat's
 *  own without one), its size if known, whether it is a provider's GIF (`original`: its standard GIF, for the
 *  download), whether it is animated and its pictures (the server says so: `MediaView.animated`, `frames`; a preview's
 *  picture: still). Null when there is none (any more): no message, a picture taken off or gone, a sticker, a preview
 *  without image. */
export interface Picture {
  src: string;
  large: string;
  size: Size | null;
  provider: boolean;
  original: string | null;
  animated: boolean;
  frames: number;
}
export function pictureOf(m: MessageView | undefined, part: ViewerPart): Picture | null {
  if (!m) return null;
  if (part.startsWith('doc:')) return docPicture(m, Number(part.slice(4)));
  if (part === 'preview') {
    const img = m.preview?.kind === 'card' ? m.preview.image : null;
    const still = { size: null, provider: false, original: null, animated: false, frames: 1 };
    return img ? { src: img, large: img, ...still } : null;
  }
  const md = m.media;
  if (!md || md.removed || !md.src || md.kind === 'sticker') return null;
  return {
    src: md.src,
    large: md.full ?? md.src,
    size: { w: md.w, h: md.h },
    provider: md.kind === 'gif',
    original: md.gif?.original ?? null,
    animated: md.animated,
    frames: md.frames,
  };
}

/** The largest box a picture takes at rest, in the area. */
export function maxBox(area: Size) {
  return {
    x: MARGIN.side,
    y: MARGIN.top,
    w: Math.max(1, area.w - 2 * MARGIN.side),
    h: Math.max(1, area.h - MARGIN.top - MARGIN.bottom),
  };
}

/** The picture (its own size `pic`) at rest, turned by `quarter`: whole in the largest box, centred, never above its
 *  own size — but a small one enlarged until its long side is MIN_SHARE of the box's short side. */
export function fitPicture(pic: Size, area: Size, quarter: number): Fit {
  const box = maxBox(area),
    odd = quarter % 2 !== 0;
  const least = Math.max(1, (MIN_SHARE * Math.min(box.w, box.h)) / Math.max(pic.w, pic.h));
  const k = Math.min(box.w / (odd ? pic.h : pic.w), box.h / (odd ? pic.w : pic.h), least);
  return { w: pic.w * k, h: pic.h * k, cx: box.x + box.w / 2, cy: box.y + box.h / 2 };
}

/** A box of the area: its top left corner, its size. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The reference box the controls are placed from: the largest landscape box (REFERENCE_RATIO) that fits the largest
 *  box (the area minus its margins), centred in it — its full height when the box is wider than the ratio, its full
 *  width when narrower. It depends on the window only, never on the picture: the same for a portrait, a landscape and
 *  a small picture. */
export function reference(area: Size): Box {
  const box = maxBox(area),
    w = Math.min(box.w, box.h * REFERENCE_RATIO),
    h = w / REFERENCE_RATIO;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/** Where the controls go, from the reference box (never the picture, its turn nor its zoom: nothing moves while it is
 *  turned or zoomed, and it passes under them). The ✕ 8 px above the box's top right corner — moved right past the info
 *  box (`info`: its right and bottom edges in the area) when it would cover it. The actions' row (Dessin, copy,
 *  download, open) 8 px under its bottom right corner. The pills (zoom, rotation) in a column stuck to the area's left
 *  edge (8 px), centred on the box's height — moved down under the info box when it would cover them. All kept in the
 *  area. */
export function places(area: Size, info: { right: number; bottom: number } | null = null) {
  const box = reference(area);
  const inside = (v: number, size: number, room: number) => Math.max(GAP, Math.min(v, room - GAP - size));
  const y = Math.max(GAP, box.y - GAP - BUTTON);
  let x = box.x + box.w - BUTTON;
  if (info && y < info.bottom + GAP && x < info.right + GAP) x = info.right + GAP;
  let top = box.y + box.h / 2 - COLUMN / 2;
  if (info) top = Math.max(top, info.bottom + GAP);
  return {
    close: { x: inside(x, BUTTON, area.w), y },
    actions: {
      x: inside(box.x + box.w - ACTIONS, ACTIONS, area.w),
      y: Math.min(box.y + box.h + GAP, area.h - GAP - BUTTON),
    },
    pills: { x: GAP, y: inside(top, COLUMN, area.h) },
  };
}

/** The box around the picture turned by `deg`, zoomed by `scale`. */
export function bounds(fit: Fit, scale: number, deg: number): Size {
  const r = (deg * Math.PI) / 180,
    c = Math.abs(Math.cos(r)),
    s = Math.abs(Math.sin(r));
  return { w: (fit.w * c + fit.h * s) * scale, h: (fit.w * s + fit.h * c) * scale };
}

/** The pan kept in bounds, on each axis: smaller than the area, the picture stays whole inside it; larger, it covers it
 *  (no empty edge). At rest size, it goes back to its place. */
export function clampPan(v: View, fit: Fit, area: Size): View {
  if (v.scale <= 1) return { ...v, scale: 1, x: 0, y: 0 };
  const b = bounds(fit, v.scale, angleOf(v));
  const axis = (t: number, size: number, room: number, c: number) => {
    const a = size / 2 - c,
      z = room - size / 2 - c;
    return clamp(t, Math.min(a, z), Math.max(a, z));
  };
  return { ...v, x: axis(v.x, b.w, area.w, fit.cx), y: axis(v.y, b.h, area.h, fit.cy) };
}

/** The zoom that makes the picture (as turned now) cover the whole area. */
export function coverScale(v: View, fit: Fit, area: Size) {
  const b = bounds(fit, 1, angleOf(v));
  return Math.max(area.w / b.w, area.h / b.h);
}
const maxZoom = (v: View, fit: Fit, area: Size) => Math.max(MAX_ZOOM, coverScale(v, fit, area) * 2);

/** Zoomed by `factor` around `at` (a point of the area): the point under it stays under it. */
export function zoomAt(v: View, factor: number, at: Point, fit: Fit, area: Size): View {
  const scale = clamp(v.scale * factor, 1, maxZoom(v, fit, area)),
    k = scale / v.scale;
  const cx = fit.cx + v.x,
    cy = fit.cy + v.y;
  return clampPan({ ...v, scale, x: at.x - (at.x - cx) * k - fit.cx, y: at.y - (at.y - cy) * k - fit.cy }, fit, area);
}
/** One step in (+1) or out (-1), around the picture's rest centre (the buttons, the keys). */
export const step = (v: View, dir: 1 | -1, fit: Fit, area: Size) =>
  zoomAt(v, dir > 0 ? STEP : 1 / STEP, { x: fit.cx + v.x, y: fit.cy + v.y }, fit, area);
/** Moved by a drag. */
export const pan = (v: View, dx: number, dy: number, fit: Fit, area: Size) =>
  clampPan({ ...v, x: v.x + dx, y: v.y + dy }, fit, area);
/** Back to its rest size and place (its turn kept): « Recentrer », `0`. */
export const rest = (v: View): View => ({ ...v, scale: 1, x: 0, y: 0 });
/** Covering the whole area, centred. */
export function cover(v: View, fit: Fit, area: Size): View {
  const scale = Math.max(1, coverScale(v, fit, area));
  return clampPan({ ...v, scale, x: area.w / 2 - fit.cx, y: area.h / 2 - fit.cy }, fit, area);
}
export const zoomed = (v: View) => v.scale > 1.001;
/** A double click: zoomed (or covering) → at rest; at rest → covering. */
export const toggleCover = (v: View, fit: Fit, area: Size) => (zoomed(v) ? rest(v) : cover(v, fit, area));
/** A quarter turn (+1 right, -1 left), always 90° in its own direction (the quarters cumulate: from 270° right goes to
 *  360°, never back to 0°), the free angle kept, the pan kept in the new bounds. */
export function turn(v: View, dir: 1 | -1, pic: Size, area: Size): View {
  const next = { ...v, quarter: v.quarter + dir };
  return clampPan(next, fitPicture(pic, area, next.quarter), area);
}
/** Upright again: the nearest multiple of 360° (the shortest way back). */
export const upright = (v: View): View => ({ ...v, quarter: 4 * Math.round(angleOf(v) / 360) || 0, free: 0 });

/** The angle (°, -180 → 180) a corner dragged from `from` to `to` turns the picture round `centre`. */
export function dragAngle(centre: Point, from: Point, to: Point) {
  const a = Math.atan2(to.y - centre.y, to.x - centre.x) - Math.atan2(from.y - centre.y, from.x - centre.x);
  const deg = (a * 180) / Math.PI;
  return deg > 180 ? deg - 360 : deg <= -180 ? deg + 360 : deg;
}

/** A corner dragged from `from` to `to` (since `start`, the view when it was grabbed; `turned`: the angle followed
 *  so far): turned round the picture's `centre` by the pointer's angle, zoomed by its distance to the centre (out:
 *  larger; in: smaller, never below the rest size) — the corner follows the pointer. */
export function dragCorner(start: View, turned: number, centre: Point, from: Point, to: Point, fit: Fit, area: Size) {
  const far = (p: Point) => Math.max(1, Math.hypot(p.x - centre.x, p.y - centre.y));
  const scale = clamp((start.scale * far(to)) / far(from), 1, maxZoom(start, fit, area));
  return clampPan({ ...start, free: start.free + turned, scale }, fit, area);
}

/** A wheel's turn as a zoom factor: a pinch of the touchpad (ctrl) moves in small steps, so it counts more. */
export function wheelFactor(deltaY: number, deltaMode: number, ctrl: boolean) {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return clamp(Math.exp(-px * (ctrl ? 0.01 : 0.002)), 0.5, 2);
}

/** The canvas of a copy turned by `deg` (any angle): the box of the turned picture (its corners left transparent),
 *  and the angle (radians) to draw the picture centred in it. */
export function rotatedCanvas(w: number, h: number, deg: number) {
  const angle = ((((deg % 360) + 360) % 360) * Math.PI) / 180;
  const c = Math.abs(Math.cos(angle)),
    s = Math.abs(Math.sin(angle));
  const side = (x: number) => Math.max(1, Math.ceil(Math.round(x * 1e6) / 1e6)); // 90°: exactly, never one pixel more
  return { width: side(w * c + h * s), height: side(w * s + h * c), angle };
}
export type DownloadAs = 'webp' | 'png' | 'gif';
export const LONG_ANIMATION = 'GIF indisponible pour une longue animation : télécharge-la en WebP.';
/** The download menu: its entries and, if any, a short note. A provider's GIF from the provider (its standard GIF;
 *  without one, the file shown); our picture as it is (WebP), or converted by the server: PNG for a still one, GIF for
 *  an animated one of LIMITS.gifFrames pictures at most (a longer one: WebP only, and the note says why). */
export function downloadChoices(pic: Picture): { choices: { as: DownloadAs; label: string }[]; note: string | null } {
  const webp = { as: 'webp', label: 'WebP (tel quel)' } as const;
  if (pic.provider) return { choices: [pic.original ? { as: 'gif', label: 'GIF' } : webp], note: null };
  if (!pic.animated) return { choices: [webp, { as: 'png', label: 'PNG' }], note: null };
  return pic.frames > LIMITS.gifFrames
    ? { choices: [webp], note: LONG_ANIMATION }
    : { choices: [webp, { as: 'gif', label: 'GIF' }], note: null };
}
const OURS = /^(.*\/media\/)([A-Za-z0-9_-]+)(?:\.webp)?(?:[?#].*)?$/;
/** Our picture's address at the server's `route` (`download?as=png`; `full`: its large version), or null. */
export function mediaRoute(src: string, route: string) {
  const m = OURS.exec(src);
  return m ? `${m[1]}${m[2]}/${route}` : null;
}
/** The server's download of our picture (`GET /media/:id/download?as=…`, update-image-formats), or null. */
export const downloadUrl = (src: string, as: DownloadAs) => mediaRoute(src, `download?as=${as}`);
const two = (n: number) => String(n).padStart(2, '0');
/** A downloaded file's name: `slopesque-<author>-<date>.<ext>` — the author's name in lower case, accents dropped, in
 *  [a-z0-9-] (32 at most; none left: no author), the message's date and time in the player's time zone
 *  (`slopesque-lea-2026-11-30-1317.webp`). The server's name (slopesque-<id>) is a direct link's. */
export function downloadName(author: string, at: number, ext: string) {
  const who = author
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 32)
    .replace(/^-+|-+$/g, '');
  const d = new Date(at);
  const date = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
  return `slopesque-${who ? `${who}-` : ''}${date}.${ext}`;
}
