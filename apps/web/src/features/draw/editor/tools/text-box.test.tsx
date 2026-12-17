// @vitest-environment happy-dom
// Texte's text boxes (spec « Texte et polices »), in the editor on a fake engine: the size in points (the profile's
// `text.pxPerPt`, shown to the half point), a press dragged past a few pixels draws a box (previewed) — a plain text
// box, in Dessin as on a book's page, its lines where the tool's vertical alignment puts them —, a short move still a
// point text; the vertical alignment beside the horizontal one restyles a chosen box; a reduced text box chosen says
// so under it, and « Accepter la taille réduite » makes the fitted size its own, to the half point (one step, undone
// at once).
import { FULL_PROFILE, makeText, type DrawDocument, type EditorProfile, type TextLayer } from '@slopesque/draw';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { EnginePointer } from '../engine/types';
import type { RichPlugin } from '../host';
import { plus, withRects } from '../test/docs';
import { fakeKit } from '../test/fake-engine';
import type { DrawEditorHandle } from '../types';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('../DrawEditor');

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => vi.restoreAllMocks());

const PAGE_PT = 300 / 72;
const PAGE_PROFILE: EditorProfile = {
  ...FULL_PROFILE,
  rich: { fit: true, valign: true },
  text: { pxPerPt: PAGE_PT, size: 18 },
};
const plugin = (): RichPlugin => ({
  Box: () => null,
  pageName: 'Page 3',
  picture: vi.fn(() => new Promise<never>(() => {})),
  key: l => `${l.w}x${l.h}`,
});
const STYLE = { font: 'lora', size: 40, weight: 400, italic: false, align: 'left' } as const;
const WORDS = 'Il était une fois une petite fille qui aimait les histoires du soir. '.repeat(3);

function mount(o: { document?: DrawDocument; profile?: EditorProfile; rich?: boolean } = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const handle = createRef<DrawEditorHandle>();
  const view = render(
    <DrawEditor
      profile={o.profile ?? FULL_PROFILE}
      document={o.document ?? withRects(1)}
      blobs={new Map()}
      onChange={onChange}
      onClose={() => {}}
      title="Dessin"
      handle={handle}
      {...(o.rich && { rich: plugin() })}
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  const engine = () => fake.current!.engines.at(-1)!;
  fireEvent.keyDown(root, { key: 't' });
  const at = (type: EnginePointer['type'], x: number, y: number): EnginePointer => ({
    type,
    p: { x, y },
    screen: { x, y },
    shift: false,
    alt: false,
    ctrl: true, // free: no snapping
  });
  const send = (...es: EnginePointer[]) => act(() => es.forEach(e => engine().emit(l => l.pointer?.(e))));
  /** Pressed at (x0, y0), dragged to (x1, y1), released there. */
  const drag = (x0: number, y0: number, x1: number, y1: number) =>
    send(at('down', x0, y0), at('move', x1, y1), at('up', x1, y1));
  const choose = (id: string) => act(() => engine().emit(l => l.selection?.([id])));
  return { root, onChange, engine, send, at, drag, choose, doc: () => handle.current!.document() };
}

const slider = () => screen.getByRole('slider', { name: 'Taille' });

describe('the size in points', () => {
  test('Dessin: 48 pt, a CSS point each (64 px); a size chosen is turned into px', () => {
    const { engine, send, at } = mount();
    expect(slider()).toHaveProperty('value', '48');
    send(at('up', 100, 100));
    expect(engine().writes[0].size).toBe(64);
    fireEvent.change(slider(), { target: { value: '24' } });
    send(at('up', 200, 200));
    expect(engine().writes[1].size).toBe(32);
  });

  test('a book’s page: 18 pt, 300/72 px each', () => {
    const { engine, send, at } = mount({ profile: PAGE_PROFILE, rich: true });
    expect(slider()).toHaveProperty('value', '18');
    send(at('up', 100, 100));
    expect(engine().writes[0].size).toBeCloseTo(18 * PAGE_PT, 6);
  });

  test('a chosen text shows the size it is drawn at, its scale included, to the half point', () => {
    const base = withRects(1);
    const t = makeText(base, { ...STYLE, text: 'Coucou' }, { x: 200, y: 100 });
    const scaled = { ...t, t: { ...t.t, scaleX: 1.3, scaleY: 1.3 } }; // 40 × 1.3 = 52 px: 39 pt
    const odd = { ...makeText(base, { ...STYLE, size: 50, text: 'x' }, { x: 0, y: 0 }), id: 'odd' }; // 37.5 pt
    const { choose } = mount({ document: plus(plus(base, scaled), odd) });
    choose(t.id);
    expect(slider()).toHaveProperty('value', '39');
    choose('odd');
    expect(slider()).toHaveProperty('value', '37.5');
  });
});

describe('a box drawn', () => {
  test('a short move: still a point text at the release', () => {
    const { engine, drag } = mount();
    drag(100, 100, 103, 102);
    expect(engine().writes[0].box).toBeNull();
    expect(engine().writes[0].t).toMatchObject({ x: 103, y: 102 });
  });

  test('Dessin: a text box of the rectangle, previewed while dragged, its lines at the top', () => {
    const { engine, send, at } = mount();
    send(at('down', 100, 100), at('move', 500, 300));
    expect(engine().previews.at(-1)?.marks?.[0].d).toBe('M100 100h400v200h-400Z');
    send(at('up', 500, 300));
    expect(engine().previews.at(-1)).toBeNull();
    const [box] = engine().writes;
    expect(box).toMatchObject({ kind: 'text', text: '', box: { w: 400, h: 200, valign: 'top' }, size: 64 });
    expect(box.t).toMatchObject({ x: 300, y: 200 });
  });

  test('never smaller than one line of the size', () => {
    const { engine, drag } = mount();
    drag(100, 100, 120, 110);
    expect(engine().writes[0].box!.w).toBe(64);
    expect(engine().writes[0].box!.h).toBeCloseTo(64 * 1.16 * 1.13);
  });

  test('on a book’s page: the same plain text box (no rich box), in the tool’s vertical alignment', () => {
    const { engine, drag } = mount({ profile: PAGE_PROFILE, rich: true });
    fireEvent.click(screen.getByRole('button', { name: /^Alignement vertical/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /En bas/ }));
    drag(100, 100, 700, 400);
    expect(engine().writes[0]).toMatchObject({ kind: 'text', box: { w: 600, h: 300, valign: 'bottom' } });
  });

  test('its end adds it: one step, undone at once', () => {
    const { engine, drag, doc, onChange } = mount();
    drag(100, 100, 500, 300);
    const draft = { ...engine().writes[0], text: 'Il était une fois' };
    act(() => engine().emit(l => l.written?.({ layer: draft, created: true, chosen: true })));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(doc().layers.at(-1)).toMatchObject({ text: 'Il était une fois', box: { w: 400, h: 200 } });
    fireEvent.click(screen.getByRole('button', { name: /Annuler/ }));
    expect(doc().layers).toHaveLength(1);
  });

  test('at the layer limit: nothing', () => {
    const { engine, drag } = mount({ document: withRects(10) });
    drag(100, 100, 700, 400);
    expect(engine().writes).toHaveLength(0);
  });
});

describe('the vertical alignment, beside the horizontal one', () => {
  test('right after « Alignement »; chosen, it moves a chosen box’s lines (one step), a point text stays', () => {
    const base = withRects(1);
    const box = makeText(base, { ...STYLE, text: 'Coucou' }, { x: 300, y: 300 }, { w: 400, h: 200, valign: 'top' });
    const { choose, doc, onChange } = mount({ document: plus(base, box) });
    const names = screen.getAllByRole('button').map(b => b.getAttribute('aria-label') ?? '');
    const at = (n: RegExp) => names.findIndex(x => n.test(x));
    expect(at(/^Alignement vertical : En haut$/)).toBe(at(/^Alignement : /) + 1);
    choose(box.id);
    fireEvent.click(screen.getByRole('button', { name: /^Alignement vertical/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Au milieu/ }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((doc().layers[1] as TextLayer).box).toEqual({ w: 400, h: 200, valign: 'center' });
  });
});

describe('a reduced text box chosen', () => {
  function full(profile: EditorProfile = FULL_PROFILE) {
    const base = withRects(1);
    const t = makeText(base, { ...STYLE, text: WORDS }, { x: 300, y: 300 }, { w: 300, h: 120, valign: 'top' });
    return { document: plus(base, t), id: t.id, profile };
  }

  test('says it under the box; « Accepter la taille réduite »: the size its own, to the half point; one step', () => {
    const { document, id } = full();
    const { choose, doc, onChange } = mount({ document });
    choose(id);
    const said = screen.getByText(/Taille réduite à \d+ % pour tenir\./);
    expect(Number(/(\d+) %/.exec(said.textContent!)![1])).toBeLessThan(100);
    // laid once measured (a ResizeObserver, silent in happy-dom): hidden until then
    fireEvent.click(screen.getByText('Accepter la taille réduite', { selector: 'button' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const kept = doc().layers.find(l => l.id === id) as TextLayer;
    expect(kept.size).toBeLessThan(40);
    expect(((kept.size / (4 / 3)) * 2) % 1).toBeCloseTo(0, 6); // a half point
    expect(kept.box).toEqual({ w: 300, h: 120, valign: 'top' });
    expect(screen.queryByText(/Taille réduite/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Annuler/ }));
    expect((doc().layers.find(l => l.id === id) as TextLayer).size).toBe(40);
  });

  test('a text that fits: no note', () => {
    const base = withRects(1);
    const roomy = makeText(base, { ...STYLE, text: 'Coucou' }, { x: 300, y: 300 }, { w: 400, h: 200, valign: 'top' });
    const { choose } = mount({ document: plus(base, roomy) });
    choose(roomy.id);
    expect(screen.queryByText(/Taille réduite/)).toBeNull();
  });
});
