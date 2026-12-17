// The home book's endpapers: cream sown with pale yellow stars and small coral dots, a row of each in turn, offset
// (the book's text, « Garde de début »). A PNG made here (pngjs, four samples a pixel), the book's picture for its
// endpapers (« Gardes › Image »), at the endpapers' shape.
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const CREAM = hex('#fff8e7'),
  STAR = hex('#ffe08a'),
  DOT = hex('#ffa79c');

/** Whether (x, y) is inside a five-pointed star of centre c and outer radius r (inner 0.45 r). */
function inStar(x, y, c, r) {
  const dx = x - c.x,
    dy = y - c.y;
  const d = Math.hypot(dx, dy);
  if (d > r) return false;
  const a = (Math.atan2(dy, dx) + Math.PI / 2 + 4 * Math.PI) % ((2 * Math.PI) / 5);
  const t = Math.abs(a - Math.PI / 5) / (Math.PI / 5);
  // between a branch's tip (t = 1) and its notch (t = 0), the edge's distance, roughly
  return d <= r * (0.45 + 0.55 * t * t);
}

/** The pattern's PNG, `w` × `h` pixels, and its SHA-256. */
export function endpaperPng(w, h) {
  const png = new PNG({ width: w, height: h });
  const cell = Math.round(w / 7);
  const marks = [];
  for (let row = -1; row * (cell / 2) < h + cell; row++)
    for (let col = -1; col * cell < w + cell; col++) {
      const star = row % 2 === 0;
      const x = col * cell + (star ? 0 : cell / 2),
        y = row * (cell / 2);
      marks.push(star ? { star, c: { x, y }, r: cell * 0.16 } : { star, c: { x, y }, r: cell * 0.06 });
    }
  const S = [0.25, 0.75];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const near = marks.filter(m => Math.abs(m.c.x - x) <= m.r + 1 && Math.abs(m.c.y - y) <= m.r + 1);
      let star = 0,
        dot = 0;
      for (const sy of S)
        for (const sx of S)
          for (const m of near) {
            const px = x + sx,
              py = y + sy;
            if (m.star ? inStar(px, py, m.c, m.r) : Math.hypot(px - m.c.x, py - m.c.y) <= m.r) {
              if (m.star) star++;
              else dot++;
              break;
            }
          }
      const i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++)
        png.data[i + k] = Math.round((CREAM[k] * (4 - star - dot) + STAR[k] * star + DOT[k] * dot) / 4);
      png.data[i + 3] = 255;
    }
  const bytes = PNG.sync.write(png);
  return { bytes, sha: createHash('sha256').update(bytes).digest('hex') };
}
