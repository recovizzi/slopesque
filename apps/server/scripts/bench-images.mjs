// Image conversion bench (openspec: update-image-formats, design.md): generated pictures through the server's own
// pipeline (dist/media: decode, then convert for each target), printing weights, sizes, qualities and times. Not
// shipped, not a test: `pnpm --filter @slopesque/server build && node apps/server/scripts/bench-images.mjs`.
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { convert, whole } from '../dist/media/convert.js';
import { decode } from '../dist/media/decode.js';
import { CHAT_FULL, FORMATS } from '../dist/media/formats.js';
import { convertDownload } from '../dist/media/download.js';

const kB = n => `${(n / 1024).toFixed(0)} kB`;
const ms = t => `${Math.round(performance.now() - t)} ms`;

/** A photo-like picture: random pictures enlarged at three scales (colour fields, shapes, texture like leaves or
 *  gravel) plus sensor noise — harder to compress than most real photos. */
async function photo(w, h) {
  const layer = (lw, lh) =>
    sharp(randomBytes(lw * lh * 3), { raw: { width: lw, height: lh, channels: 3 } })
      .resize(w, h, { kernel: 'cubic' })
      .raw()
      .toBuffer();
  const [a, b, c] = await Promise.all([
    layer(16, 12),
    layer(Math.round(w / 40), Math.round(h / 40)),
    layer(Math.round(w / 6), Math.round(h / 6)),
  ]);
  const noise = randomBytes(w * h * 3);
  for (let i = 0; i < a.length; i++)
    a[i] = Math.max(0, Math.min(255, a[i] * 0.6 + b[i] * 0.25 + c[i] * 0.15 + (noise[i] % 16) - 8));
  return sharp(a, { raw: { width: w, height: h, channels: 3 } });
}

/** A screenshot: flat background, lines of text, a few panels. */
function screenshot(w, h) {
  const lines = Array.from(
    { length: 40 },
    (_, i) =>
      `<text x="${40 + (i % 2) * 1260}" y="${60 + Math.floor(i / 2) * 64}" font-family="sans-serif" font-size="22" fill="#222">Ligne ${i} : le joueur a écrit un message assez long pour remplir la ligne, avec des chiffres 0123456789</text>`,
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#f4f4f6"/><rect x="20" y="20" width="1220" height="${h - 40}" rx="12" fill="#fff"/><rect x="1280" y="20" width="1260" height="${h - 40}" rx="12" fill="#e8eefc"/>${lines}</svg>`;
  return sharp(Buffer.from(svg)).png();
}

/** An animated GIF of `frames` pictures: `busy`, every pixel changes at each picture (the worst case); otherwise a
 *  meme — a still photo-like background and a shape moving on it. */
async function animation(w, h, frames, busy) {
  const bg = busy ? null : await (await photo(w, h)).raw().toBuffer();
  const data = Buffer.alloc(w * h * 3 * frames);
  for (let f = 0; f < frames; f++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const o = ((f * h + y) * w + x) * 3,
          i = (y * w + x) * 3;
        const shape = Math.abs(x - ((f * 7) % w)) < w / 10 && Math.abs(y - h / 2) < h / 6;
        data[o] = busy ? (x + f * 4) % 256 : shape ? 250 : bg[i];
        data[o + 1] = busy ? (y * 2 + f) % 256 : shape ? 200 : bg[i + 1];
        data[o + 2] = busy ? ((x ^ y) + f * 8) % 256 : shape ? 40 : bg[i + 2];
      }
  return sharp(data, { raw: { width: w, height: h * frames, channels: 3, pageHeight: h } }).gif({
    delay: 40,
    effort: 1,
    dither: 0,
  });
}

const samples = [
  ['photo 48 Mpx (8000 × 6000, JPEG 90)', async () => (await photo(8000, 6000)).jpeg({ quality: 90 }).toBuffer()],
  [
    'photo réduite par le panneau (4096 × 3072, WebP 92)',
    async () => (await photo(4096, 3072)).webp({ quality: 92 }).toBuffer(),
  ],
  ['photo 12 Mpx (4032 × 3024, JPEG 90)', async () => (await photo(4032, 3024)).jpeg({ quality: 90 }).toBuffer()],
  ["capture d'écran (2560 × 1440, PNG)", () => screenshot(2560, 1440).toBuffer()],
  ['panorama (12000 × 2000, JPEG 90)', async () => (await photo(12000, 2000)).jpeg({ quality: 90 }).toBuffer()],
  ['petite image (600 × 400, PNG)', async () => (await photo(600, 400)).png().toBuffer()],
  [
    'bruit pur (4096 × 3072, PNG : le pire cas)',
    () =>
      sharp(randomBytes(4096 * 3072 * 3), { raw: { width: 4096, height: 3072, channels: 3 } })
        .png({ compressionLevel: 1 })
        .toBuffer(),
  ],
  ['GIF animé, mème (480 × 270, 40 images)', async () => (await animation(480, 270, 40)).toBuffer()],
  ['long GIF animé, mème (640 × 360, 150 images)', async () => (await animation(640, 360, 150)).toBuffer()],
  [
    'GIF animé, tout bouge (480 × 270, 40 images : le pire cas)',
    async () => (await animation(480, 270, 40, true)).toBuffer(),
  ],
];

for (const [name, make] of samples) {
  const body = await make();
  let t = performance.now();
  const src = await decode(body, { heic: true, animated: true, side: CHAT_FULL.side, square: false });
  const read = ms(t);
  t = performance.now();
  const shown = await convert(src, FORMATS.chat);
  const shownTime = ms(t);
  t = performance.now();
  const full = whole(shown, src, FORMATS.chat) ? null : await convert(src, CHAT_FULL);
  const fullTime = ms(t);
  console.log(`\n${name} — reçu ${kB(body.length)}, ${src.width} × ${src.height}, lu en ${read}`);
  console.log(
    `  affichage : ${shown.width} × ${shown.height}, q${shown.quality}, ${kB(shown.data.length)}, ${shown.tries} essai(s), ${shownTime}`,
  );
  console.log(
    full
      ? `  grande    : ${full.width} × ${full.height}, q${full.quality}, ${kB(full.data.length)}, ${full.tries} essai(s), ${fullTime}`
      : '  grande    : aucune (déjà entière à l’affichage)',
  );
  const kept = full?.data ?? shown.data;
  t = performance.now();
  const dl = await convertDownload(kept, src.animated ? 'gif' : 'png');
  console.log(`  téléchargement ${src.animated ? 'GIF' : 'PNG'} : ${kB(dl.length)}, ${ms(t)}`);
}
