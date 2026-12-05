// @vitest-environment happy-dom
// An SVG file read into vectors (openspec add-draw-app, « Importer, coller, déposer »): the shapes, paths, groups and
// transforms of fixtures as our paths, their paints (attributes, the file's stylesheet, the style attribute,
// inheritance, opacities, a gradient's first stop), the size (viewBox, width and height, units) brought between 1024
// and 2048 and centred, what is left out counted — and nothing hostile kept: no script, no handler, no reference
// outside the file. DOMPurify itself needs a real browser (happy-dom's DOM is not enough for it): here the files are
// parsed by DOMParser, the e2e step imports one in Chromium.
import { pathBounds, IDENTITY_MATRIX, type Path } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { ignoredLine, readSvg, SVG_ERRORS, type SvgDrawing } from './svg';

const parse = (text: string) => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  return doc.querySelector('parsererror') ? null : doc.documentElement;
};
async function read(text: string): Promise<SvgDrawing> {
  const r = await readSvg(text, parse);
  if ('error' in r) throw new Error(r.error);
  return r;
}
const box = (p: Path) => {
  const b = pathBounds(p, IDENTITY_MATRIX)!;
  return [b.x, b.y, b.w, b.h].map(v => Math.round(v * 100) / 100);
};

const LOGO = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 100" width="200mm">
  <defs>
    <style>.st0{fill:#1E90FF}.st1, .st2 {stroke:red;stroke-width:4}#big{fill:none}</style>
    <linearGradient id="sun"><stop offset="0" stop-color="gold" stop-opacity="0.5"/><stop offset="1" stop-color="red"/></linearGradient>
  </defs>
  <title>Logo</title>
  <rect class="st0" x="0" y="0" width="100" height="100" rx="10"/>
  <g transform="translate(150 50)" fill="green" opacity="0.5">
    <circle r="40" class="st1"/>
    <ellipse rx="10" ry="5" style="fill: inherit; fill-opacity: 50%"/>
  </g>
  <path id="big" d="M0 0 L200 100" stroke="black" stroke-linecap="round"/>
  <polygon points="10,90 20,80 30,90" fill="url(#sun)"/>
  <text x="10" y="20">Bonjour</text>
  <image href="data:image/png;base64,AAAA" width="10" height="10"/>
</svg>`;

describe('a logo', () => {
  test('its shapes as paths in order, the stylesheet and attributes read, the rest counted', async () => {
    const d = await read(LOGO);
    expect(d.items.length).toBe(5);
    expect(d.ignored).toBe(0); // the text and the image are read (svg-content.test.ts)
    expect(d.texts).toHaveLength(1);
    expect(d.images).toHaveLength(1);
    const [rect, circle, ellipse, line, triangle] = d.items as [Path, Path, Path, Path, Path];
    expect(rect.fill).toBe('#1e90ffff');
    expect(rect.subpaths[0]!.nodes.length).toBe(8); // rounded corners
    expect(rect.stroke).toBeNull();
    // the group: green inherited, its opacity folded into the colours; the rule's stroke
    expect(circle.fill).toBe('#00800080');
    expect(circle.stroke).toMatchObject({ paint: '#ff000080', join: 'miter', cap: 'butt' });
    expect(ellipse.fill).toBe('#00800040'); // fill-opacity 50 % × the group's 0.5
    expect(line.fill).toBeNull(); // #big: none, by the stylesheet's id rule
    expect(line.stroke).toMatchObject({ paint: '#000000ff', cap: 'round' });
    expect(triangle.fill).toBe('#ffd70080'); // the gradient's first stop, its opacity
  });
  test('its size: 200 mm wide, the viewBox’s ratio, brought into 1024–2048, centred on (0, 0)', async () => {
    const d = await read(LOGO);
    // 200 mm = 755.9 px: brought up to 1024
    expect(d.width).toBe(1024);
    expect(d.height).toBe(512);
    const [rect] = d.items;
    expect(box(rect!)).toEqual([-512, -256, 512, 512]);
    // a stroke's width scales with it
    expect(d.items[1]!.stroke!.width).toBeCloseTo(4 * 5.12, 5);
  });
});

describe('transforms and sizes', () => {
  test('nested transforms apply in order; a big file is brought down to 2048', async () => {
    const d = await read(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4096 4096">
        <g transform="translate(2048 2048)"><g transform="scale(2)"><rect x="-100" y="-100" width="200" height="200"/></g></g>
      </svg>`,
    );
    expect([d.width, d.height]).toEqual([2048, 2048]);
    expect(box(d.items[0]!)).toEqual([-100, -100, 200, 200]); // 400 of 4096, at 2048
  });
  test('no viewBox nor size: the box of what it draws', async () => {
    const d = await read(
      `<svg xmlns="http://www.w3.org/2000/svg"><line x1="10" y1="10" x2="1210" y2="610" stroke="#000"/></svg>`,
    );
    expect([d.width, d.height]).toEqual([1200, 600]);
    expect(d.items[0]!.fill).toBeNull(); // a line has no inside
  });
  test('hidden ones are left out without a word; a fill and stroke both none draw nothing', async () => {
    const d = await read(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="5" height="5"/>
        <rect width="5" height="5" display="none"/><g style="display:none"><circle r="3"/></g>
        <rect width="5" height="5" visibility="hidden"/><rect width="5" height="5" fill="none"/></svg>`,
    );
    expect(d.items.length).toBe(1);
    expect(d.ignored).toBe(0);
  });
});

describe('nothing hostile kept', () => {
  const HOSTILE = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10" onload="alert(1)">
    <script>alert(1)</script>
    <rect width="5" height="5" onclick="alert(2)" fill="url(https://evil.example/x.svg#p)"/>
    <circle r="2" style="fill: url(http://evil.example/a#b) blue"/>
    <use xlink:href="https://evil.example/sprite.svg#icon"/>
    <image xlink:href="https://evil.example/track.png" width="10" height="10"/>
    <foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml" onclick="alert(3)">x</div></foreignObject>
  </svg>`;
  test('the shapes only: no handler, no script, every outside reference dropped, the rest counted', async () => {
    const d = await read(HOSTILE);
    // the rectangle's only paint was outside the file: none, nothing drawn; the circle's fallback taken
    expect(d.items.map(p => p.fill)).toEqual(['#0000ffff']);
    expect(d.ignored).toBe(3); // use, image, foreignObject
    const text = JSON.stringify(d);
    for (const bad of ['alert', 'evil', 'onclick', 'onload', 'script', 'http'])
      expect(text.includes(bad), bad).toBe(false);
  });
});

describe('refusals', () => {
  test('nothing we can draw, said with what was left out; an unreadable file; a file too heavy', async () => {
    expect(await readSvg(`<svg xmlns="http://www.w3.org/2000/svg"><use href="#a"/></svg>`, parse)).toEqual({
      error: `${SVG_ERRORS.empty} (${ignoredLine(1)})`,
    });
    expect(await readSvg('<svg><rect></svg>', parse)).toEqual({ error: SVG_ERRORS.unreadable });
    const many = Array.from({ length: 2001 }, () => '<rect width="1" height="1"/>').join('');
    expect(await readSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9">${many}</svg>`, parse)).toEqual({
      error: SVG_ERRORS.heavy,
    });
    expect(ignoredLine(1)).toBe('1 élément ignoré');
    expect(ignoredLine(3)).toBe('3 éléments ignorés');
  });
});
