// A small DOM → image serializer (what the book would keep if a library fails): the element cloned with its computed
// styles written inline, its pictures and the fonts it uses inlined as `data:` URLs, wrapped in an SVG
// `foreignObject`, loaded as an image from a `data:` URL (the canvas stays clean), drawn at `scale`.
const dataUrl = async src => {
  const blob = await (await fetch(src)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
};

/** The computed style of `from` written on `to`, and the same down both trees. */
function copyStyles(from, to) {
  const cs = getComputedStyle(from);
  let css = '';
  for (const name of cs) css += `${name}:${cs.getPropertyValue(name)};`;
  to.setAttribute('style', css);
  for (let i = 0; i < from.children.length; i++) copyStyles(from.children[i], to.children[i]);
}

/** The families the tree uses, from its computed styles. */
function families(el, into = new Set()) {
  for (const f of getComputedStyle(el).fontFamily.split(',')) into.add(f.trim().replace(/^["']|["']$/g, ''));
  for (const c of el.children) families(c, into);
  return into;
}

/** The `@font-face` rules of the page for `used` families, their files inlined. */
async function fontFaces(used) {
  const out = [];
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const family = rule.style.getPropertyValue('font-family').replace(/^["']|["']$/g, '');
      if (!used.has(family)) continue;
      const base = sheet.href ?? location.href;
      let css = rule.cssText;
      for (const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        if (m[1].startsWith('data:')) continue;
        css = css.replace(m[0], `url("${await dataUrl(new URL(m[1], base).href)}")`);
      }
      out.push(css);
    }
  }
  return out.join('\n');
}

/** The element as a canvas, `scale` times its CSS size. */
export async function toCanvas(el, { scale = 1 } = {}) {
  const { width, height } = el.getBoundingClientRect();
  const clone = el.cloneNode(true);
  copyStyles(el, clone);
  for (const img of clone.querySelectorAll('img')) {
    if (!img.src.startsWith('data:')) img.src = await dataUrl(img.src);
    img.removeAttribute('loading');
  }
  clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  const fonts = await fontFaces(families(el));
  const body = new XMLSerializer().serializeToString(clone);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${Math.ceil(height * scale)}" viewBox="0 0 ${width} ${height}">` +
    `<foreignObject width="100%" height="100%"><style>${fonts}</style>${body}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.ceil(height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}
