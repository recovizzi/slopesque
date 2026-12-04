// @vitest-environment happy-dom
// Texte (spec « Texte et polices »), in the editor on a fake engine: T, a click writes a new text (the secondary
// colour, the options' style), the end of a writing is ONE step (a new text added, a text written again, an emptied
// one removed; an empty new text: nothing), the layer limit, the shortcuts standing aside while writing; the options
// bar: the fonts in their own font, the handwritten ones first, a font chosen restyles the chosen text.
import { FULL_PROFILE, makeText, type DrawDocument, type EditorProfile, type TextLayer } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { EnginePointer } from '../engine/types';
import { plus, withRects } from '../test/docs';
import { fakeKit } from '../test/fake-engine';
import type { DrawEditorHandle } from '../types';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('../DrawEditor');

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mount(o: { document?: DrawDocument; profile?: EditorProfile } = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const handle = createRef<DrawEditorHandle>();
  const view = render(
    <DrawEditor
      profile={o.profile ?? FULL_PROFILE}
      document={o.document ?? withRects(2)}
      blobs={new Map()}
      onChange={onChange}
      onClose={() => {}}
      title="Dessin"
      handle={handle}
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  const engine = () => fake.current!.engines.at(-1)!;
  fireEvent.keyDown(root, { key: 't' });
  return { root, onChange, engine, doc: () => handle.current!.document() };
}

const click = (x: number, y: number): EnginePointer => ({
  type: 'up',
  p: { x, y },
  screen: { x, y },
  shift: false,
  alt: false,
  ctrl: false,
});

describe('writing a new text', () => {
  test('T: the text mode; a click writes an empty text there, in the secondary colour and the options’ style', () => {
    const { engine, doc } = mount();
    expect(engine().current).toEqual({ kind: 'text' });
    act(() => engine().emit(l => l.pointer?.(click(300, 200))));
    const [draft] = engine().writes;
    expect(draft).toMatchObject({ kind: 'text', text: '', font: 'caveat', size: 64, weight: 400, align: 'left' });
    expect(draft.fill).toBe(doc().palette.secondary);
    expect(draft.t).toMatchObject({ x: 300, y: 200 });
    expect(doc().layers).toHaveLength(2); // not in the document while it is written
  });

  test('its end adds it, chosen: one step, undone at once', () => {
    const { root, engine, onChange, doc } = mount();
    act(() => engine().emit(l => l.pointer?.(click(300, 200))));
    const draft = engine().writes[0];
    act(() =>
      engine().emit(l => l.written?.({ layer: { ...draft, text: 'Bonne nuit Inès' }, created: true, chosen: true })),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    const added = doc().layers.at(-1) as TextLayer;
    expect(added).toMatchObject({ id: draft.id, text: 'Bonne nuit Inès', name: 'Texte 1' });
    expect(engine().selected).toEqual([draft.id]);
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(doc().layers).toHaveLength(2);
  });

  test('ended by a click on the canvas: added, the canvas’ choice kept', () => {
    const { engine, doc } = mount();
    act(() => engine().emit(l => l.pointer?.(click(300, 200))));
    const draft = { ...engine().writes[0], text: 'Coucou' };
    act(() => engine().emit(l => l.written?.({ layer: draft, created: true, chosen: false })));
    expect(doc().layers.at(-1)).toMatchObject({ text: 'Coucou' });
    expect(engine().selected).toEqual([]);
  });

  test('left empty (or blank): nothing', () => {
    const { engine, onChange, doc } = mount();
    act(() => engine().emit(l => l.pointer?.(click(300, 200))));
    act(() =>
      engine().emit(l => l.written?.({ layer: { ...engine().writes[0], text: ' \n ' }, created: true, chosen: true })),
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(doc().layers).toHaveLength(2);
  });

  test('at the layer limit: nothing written, the limit said', () => {
    const { engine } = mount({ document: withRects(10) });
    act(() => engine().emit(l => l.pointer?.(click(300, 200))));
    expect(engine().writes).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('10 calques au plus');
  });

  test('while writing, the editor’s shortcuts stand aside', () => {
    const { root, engine } = mount();
    engine().writing = true;
    fireEvent.keyDown(root, { key: 'r' });
    expect(engine().current).toEqual({ kind: 'text' });
  });
});

describe('writing a text again', () => {
  function withText() {
    const base = withRects(1);
    const t = makeText(
      base,
      { text: 'Bonne nuit', font: 'lora', size: 40, weight: 400, italic: false, align: 'left' },
      { x: 200, y: 100 },
    );
    return { document: plus(base, t), text: t };
  }

  test('its words and its place in one step', () => {
    const { document, text } = withText();
    const { engine, onChange, doc } = mount({ document });
    const layer = { ...text, text: 'Bonne nuit Inès', t: { ...text.t, x: 230 } };
    act(() => engine().emit(l => l.written?.({ layer, created: false, chosen: true })));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(doc().layers[1]).toMatchObject({ text: 'Bonne nuit Inès', t: { x: 230, y: 100 } });
  });

  test('unchanged: no step; emptied: removed', () => {
    const { document, text } = withText();
    const { engine, onChange, doc } = mount({ document });
    act(() => engine().emit(l => l.written?.({ layer: text, created: false, chosen: true })));
    expect(onChange).not.toHaveBeenCalled();
    act(() => engine().emit(l => l.written?.({ layer: { ...text, text: '' }, created: false, chosen: true })));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(doc().layers.map(l => l.id)).not.toContain(text.id);
  });

  test('the options bar: the fonts in their own font, handwritten first; a font chosen restyles the chosen text', () => {
    const { document, text } = withText();
    const { engine, onChange, doc } = mount({ document });
    act(() => engine().emit(l => l.selection?.([text.id])));
    const pick = screen.getByRole('button', { name: 'Police : Lora' });
    fireEvent.click(pick);
    const options = screen.getAllByRole('option');
    expect(options.slice(0, 4).map(o => o.getAttribute('aria-label'))).toEqual([
      'Caveat',
      'Patrick Hand',
      'Pacifico',
      'Permanent Marker',
    ]);
    expect(screen.getByText('Écriture à la main')).toBeTruthy();
    const pacifico = screen.getByRole('option', { name: 'Pacifico' });
    expect(pacifico.querySelector<HTMLElement>('.draw-font-name')!.style.fontFamily).toContain('Pacifico');
    fireEvent.click(pacifico);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(doc().layers[1]).toMatchObject({ font: 'pacifico', text: 'Bonne nuit' });
    fireEvent.click(screen.getByRole('button', { name: 'Gras' }));
    expect((doc().layers[1] as TextLayer).weight).toBe(700);
  });
});
