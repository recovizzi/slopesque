// Dessin's words and small computations (openspec add-draw-app, « Accueil et projets », « Nouveau projet ») — pure,
// tested (model.test.ts): a project card's lines, the home's count, the formats' and backgrounds' names, the size line
// of the creation window, the names of new projects and of their copies, a download's file name.
import {
  containImage,
  formatSize,
  type AnimLimits,
  type BackgroundKey,
  type FormatKey,
  type Size,
} from '@slopesque/draw';
import { DAY_MS, MAX_PROJECTS, SOON_DAYS, daysLeft, type ProjectMeta } from './storage';

const MINUTE = 60_000,
  HOUR = 60 * MINUTE;
const MB = 1024 * 1024;

/** « ouvert à l'instant », « ouvert il y a 5 min », « ouvert il y a 2 h », « ouvert il y a 3 j ». */
export function openedAgo(openedAt: number, now: number) {
  const d = Math.max(0, now - openedAt);
  if (d < MINUTE) return 'ouvert à l’instant';
  if (d < HOUR) return `ouvert il y a ${Math.floor(d / MINUTE)} min`;
  if (d < DAY_MS) return `ouvert il y a ${Math.floor(d / HOUR)} h`;
  return `ouvert il y a ${Math.floor(d / DAY_MS)} j`;
}

export const layersLabel = (n: number) => (n < 2 ? `${n} calque` : `${n} calques`);

/** « supprimé dans 27 j », and whether it is soon (under 7 days: in orange). */
export function deletion(p: Pick<ProjectMeta, 'openedAt'>, now: number) {
  const days = daysLeft(p, now);
  return { text: `supprimé dans ${days} j`, soon: days < SOON_DAYS };
}

/** « 240 Ko », « 1,4 Mo », « 18 Mo ». */
export function weight(bytes: number) {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  const mb = bytes / MB;
  return `${mb.toLocaleString('fr-FR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} Mo`;
}

/** The home's count and the space the projects take: « 4/10 · 18 Mo sur cet appareil » (in memory: the count alone). */
export function countLine(projects: readonly (ProjectMeta & { thumb: Blob | null })[], memory: boolean) {
  const count = `${projects.length}/${MAX_PROJECTS}`;
  if (memory || !projects.length) return count;
  return `${count} · ${weight(projects.reduce((n, p) => n + p.bytes + (p.thumb?.size ?? 0), 0))} sur cet appareil`;
}

export const FORMAT_NAMES: Record<FormatKey, string> = {
  free: 'Libre',
  square: 'Carré',
  wide: '16:9',
  sticker: 'Sticker',
  emoji: 'Emoji',
  trump: 'Atout',
  back: 'Dos de carte',
};

export const BACKGROUND_NAMES: Record<BackgroundKey, string> = {
  white: 'Blanc',
  black: 'Noir',
  cream: 'Crème',
  sky: 'Bleu clair',
  transparent: 'Transparent',
};

const times = (s: Size) => `${s.width} × ${s.height}`;

/** A format's tile: « 1024 × 1024 » (capped when animated), « Libre »: « s'adapte, ≤ 2048 », or the picture's size. */
export function formatNote(key: FormatKey, anim: AnimLimits | null, side: number, picture: Size | null) {
  if (key !== 'free') return times(formatSize(key, anim));
  return picture ? times(picture) : `s’adapte, ≤ ${anim ? anim.side : side}`;
}

/** The creation window's size line, under the format's name: « 1024 × 768 · s'agrandit jusqu'à 2048 », « 800 × 800 ·
 *  animation : 800 px au plus ». */
export function sizeLine(key: FormatKey, size: Size, anim: AnimLimits | null, side: number) {
  const parts = [times(size)];
  if (key === 'free') parts.push(`s’agrandit jusqu’à ${anim ? anim.side : side}`);
  if (anim) parts.push(`animation : ${anim.side} px au plus`);
  return parts.join(' · ');
}

const UNTITLED = 'Sans titre';
/** `base`, or « base 2 », « base 3 »… — the first one not taken. */
function free(base: string, taken: readonly string[]) {
  const names = new Set(taken);
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

/** A new project's name: the picture's (its file name without the extension), else « Sans titre ». */
export function projectName(source: string | null, taken: readonly string[]) {
  const base = (source ?? '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .trim()
    .slice(0, NAME_MAX);
  return free(base || UNTITLED, taken);
}

/** A copy's name: « Bonne nuit (copie) », then « Bonne nuit (copie) 2 ». */
export const copyName = (name: string, taken: readonly string[]) => free(`${name} (copie)`, taken);

export const NAME_MAX = 60;
/** A name typed: trimmed, 60 characters at most; empty: refused (null). */
export const cleanName = (typed: string) => typed.trim().slice(0, NAME_MAX) || null;

/** A download's file name: the project's (« Bonne nuit Inès.png »), without the characters a file can't have. */
export const fileName = (name: string, ext: string) =>
  `${name.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').trim() || 'dessin'}.${ext}`;

/** A canvas drawn at most `box` px on its longest side (a format's tile, the creation window's preview), and the
 *  picture in it — centred, as large as it can be without distortion, at its angle: its size and angle there. */
export function preview(canvas: Size, box: number, picture: (Size & { rotation: number }) | null) {
  const k = box / Math.max(canvas.width, canvas.height);
  const board = { width: Math.round(canvas.width * k), height: Math.round(canvas.height * k) };
  if (!picture) return { board, picture: null };
  const fit = containImage(picture, canvas, picture.rotation);
  return {
    board,
    picture: { width: picture.width * fit.scale * k, height: picture.height * fit.scale * k, rotation: fit.rotation },
  };
}
