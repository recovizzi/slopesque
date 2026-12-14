// The picture of a piece of the page's DOM, by our own serializer (openspec add-book-app design.md § 5 and § 15, D-13,
// T-159): the element cloned with its computed styles written on each node, its pictures and the faces of the fonts it
// uses inlined as `data:` URLs, the whole in an SVG `foreignObject` loaded from a `data:` URL (never `blob:`, which
// taints the canvas in Chrome), drawn on a canvas at `scale`, given back as a PNG. What it needs of the page — the
// fonts' files — is given by the caller; nothing is fetched but those files and the element's own pictures.

/** A font's face the element may use: its family (as CSS names it), its file, its weight and style descriptors. */
export interface FontSource {
  family: string;
  url: string;
  weight: string;
  style: 'normal' | 'italic';
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';

/** A file (an URL, `blob:` included) as a `data:` URL. */
export async function dataUrl(src: string): Promise<string> {
  if (src.startsWith('data:')) return src;
  const blob = await (await fetch(src)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error('unreadable'));
    r.readAsDataURL(blob);
  });
}

/** The computed style of `from` written on `to`, down both trees (element by element). */
function copyStyles(from: Element, to: Element) {
  const cs = getComputedStyle(from);
  let css = '';
  for (let i = 0; i < cs.length; i++) {
    const name = cs.item(i);
    css += `${name}:${cs.getPropertyValue(name)};`;
  }
  to.setAttribute('style', css);
  for (let i = 0; i < from.children.length; i++) {
    const a = from.children[i],
      b = to.children[i];
    if (a && b) copyStyles(a, b);
  }
}

const unquote = (f: string) => f.trim().replace(/^["']|["']$/g, '');

/** The families the tree is drawn in (each element's first family: the one its faces are declared for). */
export function familiesOf(el: Element, into = new Set<string>()): Set<string> {
  for (const f of getComputedStyle(el).fontFamily.split(',')) into.add(unquote(f));
  for (const c of el.children) familiesOf(c, into);
  return into;
}

/** The `@font-face` rules of the faces of `used` families, their files inlined. */
export async function fontFaces(fonts: readonly FontSource[], used: ReadonlySet<string>): Promise<string> {
  const rules = await Promise.all(
    fonts
      .filter(f => used.has(f.family))
      .map(
        async f =>
          `@font-face{font-family:${JSON.stringify(f.family)};src:url(${JSON.stringify(await dataUrl(f.url))});` +
          `font-weight:${f.weight};font-style:${f.style};}`,
      ),
  );
  return rules.join('\n');
}

/** The clone's markup: the element and its styles as XHTML, its pictures inlined. */
async function markup(el: HTMLElement): Promise<string> {
  const clone = el.cloneNode(true);
  if (!(clone instanceof Element)) throw new Error('not an element');
  copyStyles(el, clone);
  // the root is drawn where the SVG puts it, whatever its place on the page
  clone.setAttribute('style', `${clone.getAttribute('style') ?? ''}position:static;margin:0;transform:none;`);
  for (const img of clone.querySelectorAll('img')) {
    const src = img.getAttribute('src');
    if (src) img.setAttribute('src', await dataUrl(src));
    img.removeAttribute('loading');
    img.removeAttribute('srcset');
  }
  clone.setAttribute('xmlns', XHTML_NS);
  return new XMLSerializer().serializeToString(clone);
}

/** The SVG document that draws the element at `w` × `h` px (its CSS size) on `scale` times as many. */
export async function svgOf(el: HTMLElement, o: { w: number; h: number; scale: number; fonts: readonly FontSource[] }) {
  const faces = await fontFaces(o.fonts, familiesOf(el));
  const body = await markup(el);
  const W = Math.max(1, Math.round(o.w * o.scale)),
    H = Math.max(1, Math.round(o.h * o.scale));
  const svg =
    `<svg xmlns="${SVG_NS}" width="${W}" height="${H}" viewBox="0 0 ${o.w} ${o.h}">` +
    `<foreignObject x="0" y="0" width="${o.w}" height="${o.h}"><style>${faces}</style>${body}</foreignObject></svg>`;
  return { svg, w: W, h: H };
}

/** The element as a PNG of `w` × `h` CSS px times `scale`. */
export async function pictureOf(
  el: HTMLElement,
  o: { w: number; h: number; scale: number; fonts: readonly FontSource[] },
): Promise<Blob> {
  const { svg, w, h } = await svgOf(el, o);
  const img = new Image(w, h);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2D context');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.convertToBlob({ type: 'image/png' });
}
