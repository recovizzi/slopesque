// @vitest-environment happy-dom
// The rich layers' pictures (openspec add-book-app design.md § 5, T-155, T-159): one job at a time in the queue, the
// next told once the first is answered, a failure given to its own caller only; our serializer's SVG — the element
// and its pictures inlined, the faces of the families it uses as `data:` URLs, drawn at the scale asked —; the stage
// rendering the job's text, its fonts loaded first, the fitting measured only when it is on.
import { cleanup, render } from '@testing-library/react';
import { act, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RasterJob } from './queue';
import { RasterQueue } from './queue';

const picture = vi.hoisted(() => ({ calls: [] as { w: number; h: number }[] }));
vi.mock('./serialize', async original => ({
  ...(await original<typeof import('./serialize')>()),
  pictureOf: (_el: HTMLElement, o: { w: number; h: number }) => {
    picture.calls.push({ w: o.w, h: o.h });
    return Promise.resolve(new Blob(['png'], { type: 'image/png' }));
  },
}));

const { RasterStage } = await import('./RasterStage');
const { familiesOf, fontFaces, svgOf } = await import('./serialize');

const job = (over: Partial<RasterJob> = {}): RasterJob => ({
  doc: {
    v: 1,
    dialect: 'book',
    content: [
      {
        type: 'paragraph',
        attrs: { align: null, leading: null },
        content: [{ type: 'text', text: 'Il était une fois', marks: [] }],
      },
    ],
  },
  pictures: {},
  look: { font: { kind: 'book', family: 'Pipo' }, size: 18, color: '#222222', leading: 1.3, ptPx: 300 / 72 },
  box: { w: 400, h: 200, valign: 'top' },
  fit: false,
  fonts: [],
  ready: () => Promise.resolve(),
  ...over,
});

beforeEach(() => {
  picture.calls.length = 0;
  if (!('fonts' in document) || !document.fonts)
    Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
});
afterEach(() => cleanup());

describe('the queue', () => {
  it('one job at a time: the second waits for the first’s answer, a failure goes to its own caller', async () => {
    const q = new RasterQueue();
    const told = vi.fn();
    q.subscribe(told);
    const a = q.run(job());
    const b = q.run(job());
    expect(told).toHaveBeenCalledTimes(1);
    const first = q.current()!;
    q.finish(q.current()!, { ok: false, error: new Error('no stage') });
    await expect(a).rejects.toThrow('no stage');
    expect(q.current()).not.toBe(first);
    q.finish(first, { ok: true, value: { blob: new Blob(), scale: 1 } }); // already answered: nothing
    q.finish(q.current()!, { ok: true, value: { blob: new Blob(['x']), scale: 0.8 } });
    await expect(b).resolves.toMatchObject({ scale: 0.8 });
    expect(q.current()).toBeNull();
  });

  it('keeps its jobs when it is mounted again at once (StrictMode)', async () => {
    const q = new RasterQueue();
    let settled = false;
    const settle = () => void (settled = true);
    void q.run(job({ ready: () => new Promise(() => undefined) })).then(settle, settle);
    render(
      <StrictMode>
        <RasterStage queue={q} />
      </StrictMode>,
    );
    await act(async () => void (await Promise.resolve()));
    expect(settled).toBe(false);
    expect(q.current()).not.toBeNull();
  });
});

describe('a stage unmounted mid-job', () => {
  it('rejects the job on it and the ones waiting, so that none stays at the head of the queue', async () => {
    const q = new RasterQueue();
    const running = q.run(job({ ready: () => new Promise(() => undefined) })).catch((e: Error) => e.message);
    const waiting = q.run(job()).catch((e: Error) => e.message);
    const view = render(<RasterStage queue={q} />);
    await act(async () => void (await Promise.resolve()));
    view.unmount();
    expect(await running).toBe('stage closed');
    expect(await waiting).toBe('stage closed');
    expect(q.current()).toBeNull();
  });
});

describe('the serializer', () => {
  it('the element, its pictures and the faces of its families inlined, drawn at the scale asked', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', (url: string) => {
      fetched.push(url);
      return Promise.resolve(new Response(new Blob(['font'], { type: 'font/woff2' })));
    });
    const { container } = render(
      <div style={{ fontFamily: '"Andika", serif' }}>
        <p>Bonjour</p>
        <img src="data:image/png;base64,AAAA" alt="" loading="lazy" />
      </div>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect([...familiesOf(el)]).toContain('Andika');
    const fonts = [
      { family: 'Andika', url: 'blob:andika', weight: '400', style: 'normal' as const },
      { family: 'Unused', url: 'blob:unused', weight: '400', style: 'normal' as const },
    ];
    const { svg, w, h } = await svgOf(el, { w: 100, h: 50, scale: 2, fonts });
    expect([w, h]).toEqual([200, 100]);
    expect(svg).toContain('viewBox="0 0 100 50"');
    expect(svg).toContain('<foreignObject x="0" y="0" width="100" height="50">');
    expect(svg).toContain('@font-face{font-family:"Andika";src:url("data:font/woff2;base64,');
    expect(svg).not.toContain('Unused');
    expect(svg).toContain('Bonjour');
    expect(svg).toContain('src="data:image/png;base64,AAAA"');
    expect(svg).not.toContain('loading=');
    expect(fetched).toEqual(['blob:andika']);
    expect(await fontFaces(fonts, new Set())).toBe('');
    vi.unstubAllGlobals();
  });
});

describe('the stage', () => {
  it('renders the job’s text at the box’s size, loads its fonts first, answers with its picture', async () => {
    const q = new RasterQueue();
    const shown: string[] = [];
    render(<RasterStage queue={q} />);
    let result: Promise<unknown> = Promise.resolve();
    await act(async () => {
      result = q.run(
        job({ ready: async () => void shown.push(document.querySelector('.mph-raster')?.textContent ?? '') }),
      );
    });
    await expect(result).resolves.toMatchObject({ scale: 1 });
    expect(shown).toEqual(['Il était une fois']);
    expect(picture.calls).toEqual([{ w: 400, h: 200 }]);
    await vi.waitFor(() => expect(document.querySelector('.mph-raster')).toBeNull());
  });

  it('a job whose fonts do not load fails, the next one comes on', async () => {
    const q = new RasterQueue();
    render(<RasterStage queue={q} />);
    let bad: Promise<unknown> = Promise.resolve(),
      good: Promise<unknown> = Promise.resolve();
    await act(async () => {
      bad = q.run(job({ ready: () => Promise.reject(new Error('font gone')) })).catch((e: Error) => e.message);
      good = q.run(job());
    });
    expect(await bad).toBe('font gone');
    await expect(good).resolves.toMatchObject({ scale: 1 });
  });
});
