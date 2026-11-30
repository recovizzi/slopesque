// The image viewer's logic, pure (openspec: add-image-viewer): which picture a message shows in it, where it rests (the
// area left free between the info box and the controls), its view — zoom (relative to its rest size, never below),
// pan (bounded: inside the area while smaller, covering it once larger), quarter turns and a free angle —, the zoom
// around a point, « couvrir », a corner dragged round its centre, the canvas of a copy turned by its quarter turns,
// an animated picture read from its bytes, the download's address and choices. In the area's pixels, y down.
import type { MediaView, MessageView } from '@slopesque/shared';

export interface Size {
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}

/** What the viewer shows: the picture's message and which of its pictures (its own, or its link's preview). */
export type ViewerPart = 'media' | 'preview';

/** The space kept around the picture at rest: above (the ✕, the info box), below (the controls, the reply bar). */
export const MARGIN = { top: 56, bottom: 128, side: 16 };
/** The controls' row under the picture: at least this wide (two pills, three round buttons, at 360 px). */
export const CONTROLS_MIN = 328;
/** The most the picture is zoomed (relative to its rest size), unless « couvrir » needs more. */
export const MAX_ZOOM = 8;
/** One step of the zoom buttons and keys. */
export const STEP = 1.25;

/** The view: zoom (≥ 1: the rest size), the centre's offset from its rest place, quarter turns, a free angle (°). */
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

/** The picture of a message the viewer shows: its address in the chat and its large one (`MediaView.full`, from
 *  update-image-formats; the chat's own while it is missing), its size if known, whether it is a provider's GIF. Null
 *  when there is none (any more): no message, a picture taken off or gone, a sticker, a preview without image. */
export interface Picture {
  src: string;
  large: string;
  size: Size | null;
  provider: boolean;
}
export function pictureOf(m: MessageView | undefined, part: ViewerPart): Picture | null {
  if (!m) return null;
  if (part === 'preview') {
    const img = m.preview?.kind === 'card' ? m.preview.image : null;
    return img ? { src: img, large: img, size: null, provider: false } : null;
  }
  const md = m.media;
  if (!md || md.removed || !md.src || md.kind === 'sticker') return null;
  return { src: md.src, large: largeOf(md) ?? md.src, size: { w: md.w, h: md.h }, provider: md.kind === 'gif' };
}
/** The large version (`full`), read without depending on the field: absent until update-image-formats. */
function largeOf(md: MediaView): string | null {
  return 'full' in md && typeof md.full === 'string' ? md.full : null;
}

/** The box where the picture rests, in the area. */
export function restBox(area: Size) {
  return {
    x: MARGIN.side,
    y: MARGIN.top,
    w: Math.max(1, area.w - 2 * MARGIN.side),
    h: Math.max(1, area.h - MARGIN.top - MARGIN.bottom),
  };
}

/** The picture (its own size `pic`) at rest, turned by `quarter`: whole in the rest box, centred, never above its own
 *  size. */
export function fitPicture(pic: Size, area: Size, quarter: number): Fit {
  const box = restBox(area),
    odd = quarter % 2 !== 0;
  const k = Math.min(box.w / (odd ? pic.h : pic.w), box.h / (odd ? pic.w : pic.h), 1);
  return { w: pic.w * k, h: pic.h * k, cx: box.x + box.w / 2, cy: box.y + box.h / 2 };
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
/** A quarter turn (+1 right, -1 left): the free angle dropped, the pan kept in the new bounds. */
export function turn(v: View, dir: 1 | -1, pic: Size, area: Size): View {
  const next = { ...v, quarter: (((v.quarter + dir) % 4) + 4) % 4, free: 0 };
  return clampPan(next, fitPicture(pic, area, next.quarter), area);
}
export const upright = (v: View): View => ({ ...v, quarter: 0, free: 0 });

/** The angle (°, -180 → 180) a corner dragged from `from` to `to` turns the picture round `centre`. */
export function dragAngle(centre: Point, from: Point, to: Point) {
  const a = Math.atan2(to.y - centre.y, to.x - centre.x) - Math.atan2(from.y - centre.y, from.x - centre.x);
  const deg = (a * 180) / Math.PI;
  return deg > 180 ? deg - 360 : deg <= -180 ? deg + 360 : deg;
}

/** A wheel's turn as a zoom factor: a pinch of the touchpad (ctrl) moves in small steps, so it counts more. */
export function wheelFactor(deltaY: number, deltaMode: number, ctrl: boolean) {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return clamp(Math.exp(-px * (ctrl ? 0.01 : 0.002)), 0.5, 2);
}

/** The canvas of a copy turned by `quarter` quarter turns: its size, and the angle to draw the picture centred. */
export function turnedCanvas(w: number, h: number, quarter: number) {
  const q = ((quarter % 4) + 4) % 4,
    odd = q % 2 !== 0;
  return { width: odd ? h : w, height: odd ? w : h, angle: (q * Math.PI) / 2 };
}

/** Whether a picture's bytes are animated: a GIF, a WebP whose VP8X header says so, a PNG with an `acTL` chunk. */
export function isAnimated(b: Uint8Array) {
  const text = (at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
  if (text(0, 4) === 'GIF8') return true;
  if (text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP') return text(12, 4) === 'VP8X' && (b[20]! & 0x02) !== 0;
  if (b[0] === 0x89 && text(1, 3) === 'PNG')
    for (let at = 8; at + 8 <= b.length;) {
      const len = ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0,
        type = text(at + 4, 4);
      if (type === 'acTL') return true;
      if (type === 'IDAT') return false;
      at += 12 + len;
    }
  return false;
}

export type DownloadAs = 'webp' | 'png' | 'gif';
/** The download menu's entries: a provider's GIF as it is; our picture as it is (WebP), or converted by the server (PNG
 *  for a still one, GIF for an animated one). `animated` unknown (its bytes not read): still. */
export function downloadChoices(pic: Picture, animated: boolean): { as: DownloadAs; label: string }[] {
  if (pic.provider) return [{ as: 'gif', label: 'GIF' }];
  return [
    { as: 'webp', label: 'WebP (tel quel)' },
    animated ? { as: 'gif', label: 'GIF' } : { as: 'png', label: 'PNG' },
  ];
}
const OURS = /^(.*\/media\/)([A-Za-z0-9_-]+)(?:\.webp)?(?:[?#].*)?$/;
/** Our picture's id in its address (`…/media/:id`), or null (a provider's). */
export const mediaId = (src: string) => src.match(OURS)?.[2] ?? null;
/** The server's download of our picture (`GET /media/:id/download?as=…`, update-image-formats), or null. */
export function downloadUrl(src: string, as: DownloadAs) {
  const m = src.match(OURS);
  return m ? `${m[1]}${m[2]}/download?as=${as}` : null;
}
/** A downloaded file's name: the server's (Content-Disposition, when it can be read), else slopesque-<id>.<ext>. */
export function fileName(disposition: string | null, id: string, as: DownloadAs) {
  const named = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1];
  return named ? decodeURIComponent(named) : `slopesque-${id}.${as}`;
}
