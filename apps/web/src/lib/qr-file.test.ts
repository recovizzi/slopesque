// @vitest-environment happy-dom
// The QR code as a file: the SVG is well-formed XML whose one path gives back exactly the modules of the code (its
// margin, its size, its colours written in it); a picture's plan is whole pixels per module, at least 1024 px.
import { beforeAll, describe, expect, it } from 'vitest';
import { loadQr, QR_MARGIN, qrModules } from './qr';
import { QR_FILE_PX, qrRaster, qrSvg } from './qr-file';

const URL = 'https://livres.exemple.org/pipo-le-nuage/';
const COLOURS = { dark: 'rgb(0, 0, 0)', light: 'rgb(255, 255, 255)' };

/** The grid a path of runs (`M x y h n v1 h-n z`) draws, `n` modules a side. */
function gridOf(d: string, n: number) {
  const grid = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const runs = [...d.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)];
  expect(runs.map(r => r[0]).join('')).toBe(d); // nothing else in the path
  for (const [, x, y, w, back] of runs) {
    expect(back).toBe(w);
    for (let i = 0; i < Number(w); i++) {
      expect(grid[Number(y)][Number(x) + i]).toBe(false); // each module drawn once
      grid[Number(y)][Number(x) + i] = true;
    }
  }
  return grid;
}

beforeAll(() => loadQr());

describe('the SVG file', () => {
  it('is XML with one path whose modules are the code shown, moved in by the quiet zone', () => {
    const modules = qrModules(URL, 'M')!;
    const text = qrSvg(modules, COLOURS);
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
      true,
    );
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    const svg = doc.documentElement;
    const side = modules.length + 2 * QR_MARGIN;
    const { px } = qrRaster(modules.length);
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${side} ${side}`);
    expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual([`${px}`, `${px}`]);
    expect(svg.getAttribute('shape-rendering')).toBe('crispEdges');
    const ground = svg.querySelector('rect')!;
    expect([ground.getAttribute('width'), ground.getAttribute('height')]).toEqual([`${side}`, `${side}`]);
    expect(ground.getAttribute('fill')).toBe(COLOURS.light);
    const paths = svg.querySelectorAll('path');
    expect(paths.length).toBe(1);
    expect(paths[0].getAttribute('fill')).toBe(COLOURS.dark);
    expect(paths[0].getAttribute('transform')).toBe(`translate(${QR_MARGIN} ${QR_MARGIN})`);
    expect(gridOf(paths[0].getAttribute('d')!, modules.length)).toEqual(modules);
    expect(svg.querySelector('image, foreignObject, script')).toBeNull();
  });

  it('escapes what a colour could hold that XML would not', () => {
    const text = qrSvg([[true]], { dark: 'a"<&>', light: 'white' });
    expect(text).toContain('fill="a&#34;&#60;&#38;&#62;"');
    expect(new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('path')?.getAttribute('fill')).toBe(
      'a"<&>',
    );
  });
});

describe("a picture's plan", () => {
  it('whole pixels per module, at least 1024 px a side, the quiet zone counted', () => {
    for (const count of [21, 25, 29, 33, 57, 177]) {
      const { side, scale, px } = qrRaster(count);
      expect(side).toBe(count + 2 * QR_MARGIN);
      expect(Number.isInteger(scale)).toBe(true);
      expect(px).toBe(side * scale);
      expect(px).toBeGreaterThanOrEqual(QR_FILE_PX);
      expect((scale - 1) * side).toBeLessThan(QR_FILE_PX); // the least whole scale that reaches it
    }
    expect(qrRaster(29)).toEqual({ side: 37, scale: 28, px: 1036 });
  });
});
