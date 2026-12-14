// The page of bench/book-raster.mjs: a Texte riche document rendered by the app's own view (DocView) on a sheet in a
// non-default font, and the three ways to make an image of it (snapDOM, modern-screenshot, the in-house serializer),
// each reachable from the script as `window.raster[name](scale) → { canvas, blob }`.
import { snapdom } from '@zumer/snapdom';
import { domToCanvas } from 'modern-screenshot';
import { createRoot } from 'react-dom/client';
import type { DocPicture, RichDoc } from '@slopesque/shared';
import '../../../../apps/web/src/app/styles';
import { DocView } from '../../../../apps/web/src/features/richtext/view/DocView';
import { toCanvas as inhouse } from './inhouse.js';
import './lab.css';

const REF = '0b7c6a1e-1111-4222-8333-944455566677';
const text = (t: string, ...marks: ('bold' | 'italic' | 'underline')[]) => ({
  type: 'text' as const,
  text: t,
  marks: marks.map(type => ({ type })),
});
const para = (...content: ReturnType<typeof text>[]) => ({
  type: 'paragraph' as const,
  attrs: { align: null },
  content,
});
const item = (t: string) => ({ type: 'listItem' as const, content: [para(text(t))] });

const doc: RichDoc = {
  v: 1,
  title: 'La traversée du marais',
  content: [
    {
      type: 'heading',
      attrs: { level: 1, align: null },
      content: [text('Chapitre premier')],
    },
    para(
      text('Il était une fois, au bord du marais, '),
      text('une grenouille très polie', 'bold'),
      text(' qui '),
      text('rêvait', 'italic'),
      text(' de traverser la forêt. '),
      text('Personne ne la croyait.', 'underline'),
    ),
    {
      type: 'media',
      attrs: { kind: 'image', ref: REF, gif: null, size: 'l', align: 'center', caption: 'Le marais au petit matin' },
    },
    para(text('Elle emporta trois choses dans son sac, et rien de plus :')),
    {
      type: 'bulletList',
      content: [item('une lanterne en papier'), item('un peu de pain'), item('une carte, déjà fausse')],
    },
    { type: 'blockquote', content: [para(text('« Qui ne risque rien n’a ni plume ni pain. »', 'italic'))] },
    { type: 'heading', attrs: { level: 2, align: 'center' }, content: [text('Où il est question de brume')] },
    para(
      text('La brume montait des roseaux, épaisse, tiède, pleine de petites voix. Elle marcha longtemps, '),
      text('puis plus longtemps encore', 'bold', 'italic'),
      text(', jusqu’à ce que la lanterne ne serve plus à rien.'),
    ),
  ],
};

/** A busy picture made by canvas: a gradient, circles and a caption (a `data:` URL, as the book's pictures will be). */
function picture() {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 700;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 1200, 700);
  grad.addColorStop(0, '#2b6a5a');
  grad.addColorStop(1, '#e8c26a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1200, 700);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `hsla(${(i * 37) % 360} 70% 60% / .5)`;
    g.beginPath();
    g.arc((i * 211) % 1200, (i * 97) % 700, 20 + ((i * 13) % 70), 0, 7);
    g.fill();
  }
  return c.toDataURL('image/png');
}

const pictures: Record<string, DocPicture | null> = {
  [REF]: { src: picture(), full: null, w: 1200, h: 700, animated: false },
};
const c = { members: new Map(), me: 'me', custom: [], mine: true, participants: [] };

createRoot(document.getElementById('root')!).render(
  <div id="sheet" className="bench-sheet">
    <DocView doc={doc} pictures={pictures} c={c} />
  </div>,
);

const sheet = () => document.getElementById('sheet')!;
const out = async (canvas: HTMLCanvasElement) => ({
  canvas,
  blob: await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png')),
});

window.raster = {
  snapdom: async scale => out(await (await snapdom(sheet(), { scale, embedFonts: true })).toCanvas()),
  modern: async scale => out(await domToCanvas(sheet(), { scale })),
  inhouse: async scale => out(await inhouse(sheet(), { scale })),
};
window.rasterReady = document.fonts.ready.then(() => document.fonts.load("20px 'Caveat'")).then(() => true);
