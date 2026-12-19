// The files « Terminer » downloads, read back by their structure (openspec add-book-app, book-export):
// the single HTML, the site archive (its manifest's files all there), the EPUB (its entries, OPF,
// spine, pictures and sound, and EPUBCheck when Java and its jar are there), the PDFs (the cover's one page) and
// the `.mph`. Each returns what it read, for the checks of outputs.mjs.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { jpegInfo } from '@slopesque/book';
import { strFromU8, unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { epubcheck, jarPath, javaVersion } from '../../../apps/web/scripts/epubcheck.mjs';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const text = (files, name) => (files[name] ? strFromU8(files[name]) : '');
const attrs = (tag, name) => [...tag.matchAll(new RegExp(`${name}="([^"]*)"`, 'g'))].map(m => m[1]);

/** The manifest of a book page (inline: in its script; the site: its file). */
export function manifestOf(html) {
  const m = /<script type="application\/json" id="mph-manifest">([\s\S]*?)<\/script>/.exec(html);
  return m ? JSON.parse(m[1]) : null;
}

/** Every file reference of a manifest: the textures' (full and low) and the sounds'. */
export function manifestRefs(m) {
  const t = [...m.textures.pages, m.textures.spine, ...m.textures.endpapers].filter(Boolean);
  return [...t.flatMap(x => [x.full, x.low]), ...(m.sound?.sounds ?? []).map(s => s.src)];
}

/** One file, nothing loaded from elsewhere, its manifest inline, its sounds `data:`, its head. */
export function readHtml(file) {
  const html = fs.readFileSync(file, 'utf8');
  const tags = html.match(/<(script|link|img)\b[^>]*>/g) ?? [];
  const outside = tags.flatMap(t => [...attrs(t, 'src'), ...attrs(t, 'href')]).filter(u => !u.startsWith('data:'));
  const manifest = manifestOf(html);
  return {
    html,
    manifest,
    outside,
    module: /type="module"/.test(html),
    sounds: manifest?.sound?.sounds.map(s => s.src.slice(0, 22)) ?? [],
    refsInline: manifest ? manifestRefs(manifest).every(r => r.startsWith('data:')) : false,
    lang: /<html lang="([^"]+)"/.exec(html)?.[1] ?? null,
    title: /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? null,
    og: /<meta property="og:description" content="[^"]+">/.test(html),
    icon: /<link rel="icon" href="data:image\//.test(html),
  };
}

/** The site archive: its page, its reader, its manifest, and every file the manifest names. */
export function readSite(file) {
  const files = unzipSync(fs.readFileSync(file));
  const index = text(files, 'index.html');
  const script = /<script src="([^"]+)"/.exec(index)?.[1] ?? '';
  const manifest = files['manifest.json'] ? JSON.parse(text(files, 'manifest.json')) : null;
  const refs = manifest ? manifestRefs(manifest) : [];
  return {
    names: Object.keys(files),
    script,
    hasReader: !!files[script],
    refs: refs.length,
    missing: refs.filter(r => !files[r]),
    hashed: refs.every(r => /^(textures|sounds)\/[0-9a-f]{64}\.(webp|mp3)$/.test(r)),
    fingerprints: refs.every(r => r.includes(sha256(files[r] ?? new Uint8Array()))),
  };
}

/** What the OPF must say. */
const META = [
  'pre-paginated',
  'rendition:spread',
  '<dc:title',
  '<dc:creator',
  '<dc:language',
  '<dc:identifier',
  'dcterms:modified',
];

/** The EPUB: its first entry (stored, exact), its OPF, nav, spine (its ids, its endpapers' pages), pictures and sound;
 *  `spine`: its length. */
export async function readEpub(file) {
  const bytes = fs.readFileSync(file);
  const first = {
    name: bytes.subarray(30, 38).toString(),
    method: bytes.readUInt16LE(8),
    extra: bytes.readUInt16LE(28),
    body: bytes.subarray(38, 38 + 20).toString(),
  };
  const files = unzipSync(bytes);
  const opfPath = /full-path="([^"]+)"/.exec(text(files, 'META-INF/container.xml'))?.[1] ?? '';
  const opf = text(files, opfPath);
  const base = opfPath.replace(/[^/]*$/, '');
  const items = [...opf.matchAll(/<item\b[^>]*>/g)].map(m => ({
    href: base + attrs(m[0], 'href')[0],
    type: attrs(m[0], 'media-type')[0],
    props: attrs(m[0], 'properties')[0] ?? '',
    id: attrs(m[0], 'id')[0],
  }));
  const spine = [...opf.matchAll(/<itemref\b[^>]*>/g)].map(m => m[0]);
  const media = Object.keys(files).filter(n => /\.(jpe?g|png|mp3)$/.test(n));
  const pages = items.filter(i => i.type === 'application/xhtml+xml' && !i.props.includes('nav'));
  /** A page's picture: its path in the zip and its JPEG's size (null: not a JPEG). */
  const pictureOf = page => {
    const img = /<img[^>]* src="([^"]+)"/.exec(text(files, page.href))?.[1];
    const path = img ? new URL(img, `file:///${page.href}`).pathname.slice(1) : '';
    return { path, info: jpegInfo(files[path] ?? new Uint8Array()) };
  };
  const viewports = pages.every(p => {
    const vp = /<meta name="viewport" content="width=(\d+), height=(\d+)"/.exec(text(files, p.href));
    const { info } = pictureOf(p);
    return !!vp && !!info && info.width === Number(vp[1]) && info.height === Number(vp[2]);
  });
  const ids = spine.map(s => attrs(s, 'idref')[0]);
  const byId = id => pages.find(p => p.id === id) ?? { href: '' };
  /** The spine's endpapers and its first interior page: their picture, its size, their words. */
  const read = id => {
    const { path, info } = pictureOf(byId(id));
    const x = text(files, byId(id).href);
    return { id, path, w: info?.width ?? 0, h: info?.height ?? 0, words: /mph-text|<audio|<button/.test(x) };
  };
  const xhtml = pages.map(p => text(files, p.href)).join('\n');
  const java = javaVersion();
  const jar = jarPath();
  const check = java && fs.existsSync(jar) ? await epubcheck(jar, file) : null;
  return {
    first,
    opf: !!opf,
    meta: META.filter(k => !opf.includes(k)),
    spine: spine.length,
    ids,
    endpapers: ids.filter(id => id.startsWith('endpaper-')).map(read),
    page1: read(ids[2] ?? ''),
    sides: spine.map(s => (/page-spread-right/.test(s) ? 'R' : /page-spread-left/.test(s) ? 'L' : '-')).join(''),
    nav: items.some(i => i.props.includes('nav') && files[i.href]),
    cover: items.some(i => i.props.includes('cover-image')),
    orphans: media.filter(n => !items.some(i => i.href === n)),
    absent: items.filter(i => !files[i.href]).map(i => i.href),
    viewports,
    audio: (xhtml.match(/<audio\b[^>]*>/g) ?? []).map(a => ({ loop: /\bloop\b/.test(a), auto: /autoplay/.test(a) })),
    epubcheck: check,
  };
}

/** A PDF read back by pdf-lib: its pages' boxes in mm, its JPEGs, its colour intent. */
export async function readPdf(file) {
  const bytes = fs.readFileSync(file);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const mm = r => ({ x: (r.x / 72) * 25.4, y: (r.y / 72) * 25.4, w: (r.width / 72) * 25.4, h: (r.height / 72) * 25.4 });
  const raw = bytes.toString('latin1');
  return {
    head: raw.slice(0, 5),
    pages: doc
      .getPages()
      .map(p => ({ media: mm(p.getMediaBox()), bleed: mm(p.getBleedBox()), trim: mm(p.getTrimBox()) })),
    jpegs: (raw.match(/\/DCTDecode/g) ?? []).length,
    srgb: /\/OutputIntent/.test(raw) && /\/ICCBased/.test(raw),
    cmyk: /\/DeviceCMYK/.test(raw),
  };
}

/** `inner` inside `outer`, to 1/100 mm. */
export const within = (inner, outer) =>
  inner.x >= outer.x - 0.01 &&
  inner.y >= outer.y - 0.01 &&
  inner.x + inner.w <= outer.x + outer.w + 0.01 &&
  inner.y + inner.h <= outer.y + outer.h + 0.01;

/** The `.mph`: the project's files, no versions. */
export function readMph(file) {
  const files = unzipSync(fs.readFileSync(file));
  const names = Object.keys(files);
  const info = files['mph.json'] ? JSON.parse(text(files, 'mph.json')) : {};
  return {
    info: Number.isInteger(info.mphVersion) && typeof info.extensionVersion === 'string',
    book: !!files['book.json'],
    pages: names.filter(n => /^pages\/[0-9A-Z]{26}\.json$/.test(n)).length,
    assets: names.filter(n => n.startsWith('assets/')).every(n => n.includes(sha256(files[n]))),
    mp3: names.some(n => /^assets\/[0-9a-f]{64}\.mp3$/.test(n)),
    versions: names.some(n => n.startsWith('versions/')),
  };
}
