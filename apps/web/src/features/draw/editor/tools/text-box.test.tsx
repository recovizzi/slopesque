// @vitest-environment happy-dom
// Texte's text boxes (spec « Texte et polices »), in the editor on a fake engine: the size in points (the profile's
// `text.pxPerPt`), a press dragged past a few pixels draws a box (previewed) — a plain text box in Dessin, a rich one
// written in the host's box at once in an editor that writes rich texts, added with its text when the writing ends
// (one step), never when it stays empty —, a short move still a point text; a reduced text box chosen says so under
// it, and « Appliquer la taille » makes the fitted size its own (one step, undone at once).
import {
  FULL_PROFILE,
  makeText,
  richOfLines,
  type DrawDocument,
  type EditorProfile,
  type RichLayer,
  type TextLayer,
} from '@slopesque/draw';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { EnginePointer } from '../engine/types';
import type { RichBoxProps, RichPlugin } from '../host';
import { plus, withRects } from '../test/docs';
import { fakeKit } from '../test/fake-engine';
import type { DrawEditorHandle } from '../types';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('../DrawEditor');

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => vi.restoreAllMocks());

const RICH_PROFILE: EditorProfile = {
  ...FULL_PROFILE,
  rich: { fit: true, valign: true },
  text: { pxPerPt: 300 / 72, size: 18 },
};
const WORDS = richOfLines([
  {
    text: 'Il était',
    style: { font: 'inter', size: 18, colour: '#000000', bold: false, italic: false },
    align: 'left',
    leading: null,
  },
]);

function FakeBox({ layer, onChange, close, start }: RichBoxProps) {
  return (
    <div data-testid="box" data-start={JSON.stringify(start)}>
      {`${layer.w}x${layer.h}`}
      <button onClick={() => onChange({ doc: WORDS })}>Écrire des mots</button>
      <button onClick={close}>Fermer la boîte</button>
    </div>
  );
}

const plugin = (): RichPlugin => ({
  Box: FakeBox,
  pageName: 'Page 3',
  picture: vi.fn(() => new Promise<never>(() => {})),
  key: l => `${l.w}x${l.h}`,
});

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
  return { root, onChange, engine, send, at, drag, doc: () => handle.current!.document() };
}

describe('the size in points', () => {
  test('Dessin: 48 pt, a CSS point each (64 px); a size chosen is turned into px', () => {
    const { engine, send, at } = mount();
    expect(screen.getByRole('slider', { name: 'Taille' })).toHaveProperty('value', '48');
    send(at('up', 100, 100));
    expect(engine().writes[0].size).toBe(64);
    fireEvent.change(screen.getByRole('slider', { name: 'Taille' }), { target: { value: '24' } });
    send(at('up', 200, 200));
    expect(engine().writes[1].size).toBe(32);
  });

  test('a chosen text shows the size it is drawn at, its scale included', () => {
    const base = withRects(1);
    const t = makeText(
      base,
      { text: 'Coucou', font: 'lora', size: 40, weight: 400, italic: false, align: 'left' },
      {
        x: 200,
        y: 100,
      },
    );
    const scaled = { ...t, t: { ...t.t, scaleX: 1.2, scaleY: 1.2 } };
    const { engine } = mount({ document: plus(base, scaled) });
    act(() => engine().emit(l => l.selection?.([t.id])));
    expect(screen.getByRole('slider', { name: 'Taille' })).toHaveProperty('value', '36');
  });
});

describe('a box drawn', () => {
  test('a short move: still a point text at the release', () => {
    const { engine, drag } = mount();
    drag(100, 100, 103, 102);
    expect(engine().writes[0].box).toBeNull();
    expect(engine().writes[0].t).toMatchObject({ x: 103, y: 102 });
  });

  test('Dessin: a plain text box of the rectangle, previewed while dragged', () => {
    const { engine, send, at } = mount();
    send(at('down', 100, 100), at('move', 500, 300));
    expect(engine().previews.at(-1)?.marks?.[0].d).toBe('M100 100h400v200h-400Z');
    send(at('up', 500, 300));
    expect(engine().previews.at(-1)).toBeNull();
    const [box] = engine().writes;
    expect(box).toMatchObject({ kind: 'text', text: '', box: { w: 400, h: 200 }, size: 64 });
    expect(box.t).toMatchObject({ x: 300, y: 200 });
  });

  test('never smaller than one line of the size', () => {
    const { engine, drag } = mount();
    drag(100, 100, 120, 110);
    expect(engine().writes[0].box!.w).toBe(64);
    expect(engine().writes[0].box!.h).toBeCloseTo(64 * 1.16 * 1.13);
  });

  test('in a book’s page: a rich box written at once, in the tool’s style; added with its text, one step', () => {
    const { engine, drag, doc, onChange } = mount({ profile: RICH_PROFILE, rich: true });
    drag(100, 100, 700, 400);
    expect(engine().writes).toHaveLength(0);
    const box = screen.getByTestId('box');
    expect(box.textContent).toContain('600x300');
    expect(JSON.parse(box.dataset.start!)).toMatchObject({ font: 'caveat', size: 18, bold: false });
    expect(doc().layers).toHaveLength(1); // not in the drawing while it is written
    fireEvent.click(screen.getByRole('button', { name: 'Écrire des mots' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la boîte' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const added = doc().layers.at(-1) as RichLayer;
    expect(added).toMatchObject({ kind: 'rich', w: 600, h: 300, valign: 'top', t: { x: 400, y: 250 } });
    expect(added.doc).toEqual(WORDS);
    fireEvent.click(screen.getByRole('button', { name: /Annuler/ }));
    expect(doc().layers).toHaveLength(1);
  });

  test('a rich box left empty: nothing added, no step', () => {
    const { drag, doc, onChange } = mount({ profile: RICH_PROFILE, rich: true });
    drag(100, 100, 700, 400);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la boîte' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(doc().layers).toHaveLength(1);
  });

  test('at the layer limit: no box', () => {
    const { engine, drag } = mount({ document: withRects(10), profile: RICH_PROFILE, rich: true });
    drag(100, 100, 700, 400);
    expect(screen.queryByTestId('box')).toBeNull();
    expect(engine().writes).toHaveLength(0);
  });
});

describe('a reduced text box chosen', () => {
  function full() {
    const base = withRects(1);
    const style = { font: 'lora', size: 40, weight: 400, italic: false, align: 'left' } as const;
    const words = 'Il était une fois une petite fille qui aimait les histoires du soir. '.repeat(3);
    const t = makeText(base, { ...style, text: words }, { x: 300, y: 300 }, { w: 300, h: 120 });
    return { document: plus(base, t), id: t.id };
  }

  test('says it under the box; « Appliquer la taille » makes it the text’s own: one step, the note gone', () => {
    const { document, id } = full();
    const { engine, doc, onChange } = mount({ document });
    act(() => engine().emit(l => l.selection?.([id])));
    const said = screen.getByText(/Taille réduite à \d+ % pour tenir\./);
    const pct = Number(/(\d+) %/.exec(said.textContent!)![1]);
    expect(pct).toBeLessThan(100);
    // laid once measured (a ResizeObserver, silent in happy-dom): hidden until then
    fireEvent.click(screen.getByText('Appliquer la taille', { selector: 'button' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const kept = doc().layers.find(l => l.id === id) as TextLayer;
    expect(kept.size).toBeLessThan(40);
    expect(kept.box).toEqual({ w: 300, h: 120 }); // the box unchanged
    expect(screen.queryByText(/Taille réduite/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Annuler/ }));
    expect((doc().layers.find(l => l.id === id) as TextLayer).size).toBe(40);
  });

  test('a text that fits, or a point text: no note', () => {
    const base = withRects(1);
    const style = { font: 'lora', size: 40, weight: 400, italic: false, align: 'left' } as const;
    const roomy = makeText(base, { ...style, text: 'Coucou' }, { x: 300, y: 300 }, { w: 400, h: 200 });
    const { engine } = mount({ document: plus(base, roomy) });
    act(() => engine().emit(l => l.selection?.([roomy.id])));
    expect(screen.queryByText(/Taille réduite/)).toBeNull();
  });
});
