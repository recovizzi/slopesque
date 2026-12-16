// The demo book's pictures, drawn on an offscreen canvas (no file, no network): pages with an illustration, a page
// number, a few lines of text and a strip of colour patches (to judge the colours), covers with their wrap, a spine
// with its title, endpapers with a pattern. Seeded: the same picture every time.
import { seeded } from '../math.js';

type Ctx = OffscreenCanvasRenderingContext2D;

export interface Palette {
  hue: number;
}

/** Known sRGB colours: a page shows them as they are, or the light changes them (spec T-133). */
export const PATCHES = [
  '#e63946',
  '#f4a261',
  '#e9c46a',
  '#2a9d8f',
  '#264653',
  '#8ab17d',
  '#6d597a',
  '#111111',
  '#ffffff',
];

const hsl = (h: number, s: number, l: number) => `hsl(${h % 360} ${s}% ${l}%)`;

/** The colour chart (the demo book's last page, spec T-133): known sRGB colours in big patches — the strip's, light
 *  ones (where the light shows most) and greys — each at its centre (fractions of the picture, from its top left). */
export const CHART: readonly { hex: string; x: number; y: number }[] = [
  ...PATCHES,
  '#fde2e4',
  '#fff1c1',
  '#d8f3dc',
  '#cddafd',
  '#f6e7d8',
  '#bdbdbd',
  '#7f7f7f',
].map((hex, i) => ({ hex, x: 0.2 + (i % 4) * 0.2, y: 0.3 + Math.floor(i / 4) * 0.17 }));

/** The chart's background: white paper. */
export const CHART_PAPER = '#ffffff';

function canvas(w: number, h: number): { c: OffscreenCanvas; g: Ctx } {
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext('2d');
  if (!g) throw new Error('Pas de contexte 2D');
  return { c, g };
}

function lines(g: Ctx, text: string[], x: number, y: number, size: number, color: string): void {
  g.fillStyle = color;
  g.font = `${size}px Georgia, 'Times New Roman', serif`;
  text.forEach((t, i) => g.fillText(t, x, y + i * size * 1.45));
}

const STORY = [
  'Il était une fois un petit nuage',
  'qui voulait voir la mer. Chaque matin,',
  'il demandait au vent de l’emmener',
  'un peu plus loin, au-delà des collines.',
];

/** An interior page: sky, hills, a sun, its number, a few lines, the colour patches. */
export function pagePicture(w: number, h: number, page: number, seed: number): OffscreenCanvas {
  const { c, g } = canvas(w, h);
  const rand = seeded(seed * 97 + page);
  const hue = (page * 37 + seed * 11) % 360;
  // sizes follow the short side: a landscape page keeps its text inside its block
  const k = Math.min(w, h) / 1000;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, hsl(hue + 190, 60, 78));
  sky.addColorStop(1, hsl(hue + 170, 50, 92));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = hsl(hue + 40, 90, 62);
  g.beginPath();
  g.arc(w * (0.2 + 0.6 * rand()), h * 0.22, 70 * k, 0, Math.PI * 2);
  g.fill();
  for (let layer = 0; layer < 3; layer++) {
    g.fillStyle = hsl(hue + 90 + layer * 12, 45, 55 - layer * 10);
    g.beginPath();
    g.moveTo(0, h);
    const base = h * (0.55 + layer * 0.08);
    for (let x = 0; x <= w; x += w / 24)
      g.lineTo(x, base - Math.sin(x / (w / (2 + layer)) + rand() * 0.4 + layer) * 60 * k);
    g.lineTo(w, h);
    g.fill();
  }
  // the paper block with the text, the number, the patches
  g.fillStyle = 'rgba(255, 252, 244, 0.9)';
  g.fillRect(w * 0.08, h * 0.7, w * 0.84, h * 0.22);
  lines(g, STORY, w * 0.11, h * 0.76, 28 * k, '#2b2622');
  g.fillStyle = '#2b2622';
  g.font = `bold ${120 * k}px Georgia, serif`;
  g.textAlign = page % 2 === 1 ? 'right' : 'left';
  g.fillText(String(page), page % 2 === 1 ? w * 0.92 : w * 0.08, h * 0.16);
  g.textAlign = 'left';
  const sw = (w * 0.84) / PATCHES.length;
  PATCHES.forEach((p, i) => {
    g.fillStyle = p;
    g.fillRect(w * 0.08 + i * sw, h * 0.94, sw, h * 0.035);
  });
  return c;
}

/** The colour chart page: its title, then its patches (`CHART`). */
export function chartPicture(w: number, h: number): OffscreenCanvas {
  const { c, g } = canvas(w, h);
  const k = Math.min(w, h) / 1000;
  g.fillStyle = CHART_PAPER;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b2622';
  g.font = `bold ${56 * k}px Georgia, serif`;
  g.textAlign = 'center';
  g.fillText('Couleurs connues', w / 2, h * 0.14);
  const side = Math.min(w * 0.16, h * 0.14);
  for (const p of CHART) {
    g.fillStyle = p.hex;
    g.fillRect(p.x * w - side / 2, p.y * h - side / 2, side, side);
  }
  return c;
}

/** A cover's surface (face and wrap); `back`: the back cover (its spine on the right). */
export function coverPicture(
  w: number,
  h: number,
  face: { x: number; y: number; w: number; h: number },
  title: string,
  author: string,
  back: boolean,
  hue: number,
): OffscreenCanvas {
  const { c, g } = canvas(w, h);
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, hsl(hue, 55, 40));
  bg.addColorStop(1, hsl(hue + 30, 60, 28));
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const rand = seeded(hue);
  g.fillStyle = 'rgba(255, 240, 200, 0.85)';
  for (let i = 0; i < 60; i++) {
    g.beginPath();
    g.arc(rand() * w, rand() * h, (1 + rand() * 3) * (w / 800), 0, Math.PI * 2);
    g.fill();
  }
  const k = face.w / 1000;
  g.textAlign = 'center';
  g.fillStyle = '#fff6e0';
  if (back) {
    g.font = `${34 * k}px Georgia, serif`;
    g.fillText('Une histoire faite à la maison.', face.x + face.w / 2, face.y + face.h * 0.45);
  } else {
    g.fillStyle = 'rgba(255, 246, 224, 0.95)';
    g.beginPath();
    g.ellipse(face.x + face.w / 2, face.y + face.h * 0.55, face.w * 0.28, face.h * 0.16, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff6e0';
    g.font = `bold ${84 * k}px Georgia, serif`;
    g.fillText(title, face.x + face.w / 2, face.y + face.h * 0.22, face.w * 0.86);
    g.font = `italic ${44 * k}px Georgia, serif`;
    g.fillText(author, face.x + face.w / 2, face.y + face.h * 0.88, face.w * 0.8);
  }
  return c;
}

/** The spine: its title along it, read with the book lying on its back cover (bottom to top). */
export function spinePicture(w: number, h: number, title: string, hue: number): OffscreenCanvas {
  const { c, g } = canvas(w, h);
  g.fillStyle = hsl(hue + 15, 55, 32);
  g.fillRect(0, 0, w, h);
  if (!title) return c;
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(-Math.PI / 2);
  g.fillStyle = '#fff6e0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${w * 0.5}px Georgia, serif`;
  g.fillText(title, 0, 0, h * 0.8);
  g.restore();
  return c;
}

/** An endpaper: a pattern of small clouds. */
export function endpaperPicture(w: number, h: number, hue: number): OffscreenCanvas {
  const { c, g } = canvas(w, h);
  g.fillStyle = hsl(hue + 200, 35, 90);
  g.fillRect(0, 0, w, h);
  g.fillStyle = hsl(hue + 200, 40, 80);
  const step = w / 8;
  for (let y = step / 2; y < h; y += step)
    for (let x = ((y / step) % 2) * (step / 2) + step / 4; x < w; x += step) {
      g.beginPath();
      g.arc(x, y, step * 0.18, 0, Math.PI * 2);
      g.arc(x + step * 0.16, y - step * 0.06, step * 0.14, 0, Math.PI * 2);
      g.fill();
    }
  return c;
}
