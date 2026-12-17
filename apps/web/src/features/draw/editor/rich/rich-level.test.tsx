// @vitest-environment happy-dom
// The rich text's « Texte » level (spec draw-app « Calque texte riche »), on a fake engine and a fake host box: opened
// by a double click, Entrée or « Écrire »; the drawing's chrome gone, the trail and « Terminé » in its place; the
// box's changes ONE step when the writing ends (none when nothing changed), by « Terminé », Échap or a click beside
// it; the layer hidden on the canvas meanwhile; the picture made by the host laid without a step; a text made rich
// and back; in a compact bar, its options behind « ⋯ ». Without the profile's `rich` or the host's plug-in, none of it.
import {
  FULL_PROFILE,
  makeRich,
  makeText,
  richOfLines,
  type DrawDocument,
  type EditorProfile,
  type RichLayer,
} from '@slopesque/draw';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { RichBoxProps, RichPlugin } from '../host';
import { EditorContext } from '../store/context';
import { plus, storeOf, withRects } from '../test/docs';
import { fakeKit } from '../test/fake-engine';
import type { DrawEditorHandle } from '../types';
import { RichOptions } from './RichOptions';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('../DrawEditor');

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => vi.restoreAllMocks());

const RICH_PROFILE: EditorProfile = { ...FULL_PROFILE, rich: { fit: true, valign: true } };
const PICTURE = 'a'.repeat(64);
const STYLE = { font: 'inter', size: 12, colour: '#000000', bold: false, italic: false } as const;

function FakeBox({ layer, onChange, close, zoom }: RichBoxProps) {
  return (
    <div data-testid="box" data-zoom={zoom}>
      {layer.id}
      <button onClick={() => onChange({ valign: 'center' })}>Au milieu</button>
      <button onClick={() => onChange({ valign: 'bottom' })}>En bas</button>
      <button onClick={close}>Fermer la boîte</button>
    </div>
  );
}

/** The host's plug-in; its pictures made (`made`) or still on their way. */
const plugin = (made = false, scale?: number): RichPlugin => ({
  Box: FakeBox,
  pageName: 'Page 3',
  picture: vi.fn((l: RichLayer) => {
    if (!made) return new Promise<never>(() => {});
    const blob = new Blob(['p'], { type: 'image/png' });
    return Promise.resolve({ id: PICTURE, blob, asset: { mime: 'image/png', w: l.w, h: l.h, bytes: 1 }, scale });
  }),
  key: l => `${l.valign}|${l.w}x${l.h}`,
});

/** Waits for `check` to pass, the picture's updates inside act. */
const settled = (check: () => void) => act(() => vi.waitFor(check));

function withRich() {
  const base = withRects(1);
  const rich = makeRich(
    base,
    {
      w: 300,
      h: 200,
      doc: richOfLines([{ text: 'Il était', style: STYLE, align: 'left', leading: null }]),
      valign: 'top',
    },
    { x: 300, y: 300 },
  );
  return { document: plus(base, rich), rich };
}

function mount(o: { document?: DrawDocument; profile?: EditorProfile; rich?: RichPlugin | null } = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const handle = createRef<DrawEditorHandle>();
  const made = withRich();
  const rich = o.rich === undefined ? plugin() : o.rich;
  render(
    <DrawEditor
      profile={o.profile ?? RICH_PROFILE}
      document={o.document ?? made.document}
      blobs={new Map()}
      onChange={onChange}
      title="Page 3"
      handle={handle}
      {...(rich && { rich })}
    />,
  );
  const root = document.querySelector<HTMLElement>('.draw-editor')!;
  const engine = () => fake.current!.engines.at(-1)!;
  const doc = () => handle.current!.document();
  const layer = () => doc().layers.find(l => l.id === made.rich.id) as RichLayer;
  const open = () => act(() => engine().emit(l => l.doubleClick?.({ p: { x: 300, y: 300 }, id: made.rich.id })));
  const box = () => screen.queryByTestId('box');
  const undo = () => screen.getByRole('button', { name: /Annuler/ });
  return { root, onChange, engine, doc, layer, open, box, undo, rich, handle, id: made.rich.id };
}

describe('the « Texte » level', () => {
  test('a double click opens it: the host’s box, the trail, « Terminé »; the chrome gone, the layer hidden', () => {
    const { open, box, engine, id } = mount();
    expect(screen.getByRole('button', { name: /Formes/ })).toBeTruthy();
    open();
    expect(box()?.textContent).toContain(id);
    expect(screen.getByText('Texte')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Terminé' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Formes/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Animer' })).toBeNull();
    expect(engine().shown!.layers.find(l => l.id === id)!.hidden).toBe(true);
    expect(engine().current).toEqual({ kind: 'pointer', cursor: 'default' });
  });

  test('the host opens it by the handle (a « Page texte » just made); not on another layer, not twice', () => {
    const { handle, box, id } = mount();
    expect(handle.current!.write('nope')).toBe(false);
    expect(box()).toBeNull();
    act(() => void expect(handle.current!.write(id)).toBe(true));
    expect(box()?.textContent).toContain(id);
    expect(handle.current!.selection()).toEqual([id]);
    expect(handle.current!.write(id)).toBe(false);
  });

  test('its changes are ONE step when it ends; undone at once', () => {
    const { open, layer, onChange, undo } = mount();
    open();
    const before = onChange.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Au milieu' }));
    fireEvent.click(screen.getByRole('button', { name: 'En bas' }));
    expect(layer().valign).toBe('top'); // kept until the end
    fireEvent.click(screen.getByRole('button', { name: 'Terminé' }));
    expect(layer().valign).toBe('bottom');
    expect(screen.queryByTestId('box')).toBeNull();
    expect(screen.getByRole('button', { name: /Formes/ })).toBeTruthy();
    expect(onChange.mock.calls.length).toBeGreaterThan(before);
    fireEvent.click(undo());
    expect(layer().valign).toBe('top');
  });

  test('nothing changed: no step; Échap, the box’s own close and a click beside it end it', () => {
    const { open, box, root, engine, undo } = mount();
    open();
    fireEvent.keyDown(root, { key: 'Escape' });
    expect(box()).toBeNull();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la boîte' }));
    expect(box()).toBeNull();
    open();
    act(() =>
      engine().emit(l =>
        l.pointer?.({ type: 'down', p: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, shift: false, alt: false, ctrl: false }),
      ),
    );
    expect(box()).toBeNull();
    expect(undo().hasAttribute('disabled')).toBe(true);
  });

  test('Entrée on the chosen rich text, or « Écrire », opens it; while it is open the drawing’s keys stand aside', () => {
    const { root, engine, box, id, layer } = mount();
    act(() => engine().emit(l => l.selection?.([id])));
    fireEvent.keyDown(root, { key: 'Enter' });
    expect(box()).toBeTruthy();
    fireEvent.keyDown(root, { key: 'Delete' });
    fireEvent.keyDown(root, { key: 'r' });
    expect(layer()).toBeTruthy();
    fireEvent.keyDown(root, { key: 'Escape' });
    expect(box()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Écrire' }));
    expect(box()).toBeTruthy();
  });

  test('Échap with a menu of the text’s bar open is the menu’s: the writing goes on', () => {
    const { open, box, root } = mount();
    open();
    const menu = render(<div role="menu" />);
    fireEvent.keyDown(root, { key: 'Escape' });
    expect(box()).toBeTruthy();
    menu.unmount();
    fireEvent.keyDown(root, { key: 'Escape' });
    expect(box()).toBeNull();
  });
});

describe('the picture', () => {
  test('made by the host for a layer without one, laid without a step', async () => {
    const { rich, layer, undo } = mount({ rich: plugin(true) });
    expect(rich!.picture).toHaveBeenCalledTimes(1);
    await settled(() => expect(layer().picture).toBe(PICTURE));
    expect(layer().pictureKey).toBe('top|300x200');
    expect(undo().hasAttribute('disabled')).toBe(true);
  });

  test('with the fitting’s scale the host measured, laid with it', async () => {
    const { layer, undo } = mount({ rich: plugin(true, 0.6) });
    await settled(() => expect(layer().picture).toBe(PICTURE));
    expect(layer().fit).toEqual({ on: true, scale: 0.6 });
    expect(undo().hasAttribute('disabled')).toBe(true);
  });

  test('made again after a writing that changed it', async () => {
    const { rich, layer, open } = mount({ rich: plugin(true) });
    await settled(() => expect(layer().picture).toBe(PICTURE));
    open();
    fireEvent.click(screen.getByRole('button', { name: 'En bas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Terminé' }));
    await settled(() => expect(layer().pictureKey).toBe('bottom|300x200'));
    expect(rich!.picture).toHaveBeenCalledTimes(2);
  });
});

describe('the conversions', () => {
  test('« Texte riche » makes a chosen text rich and opens it; « Texte simple » makes it plain again', () => {
    const base = withRects(1);
    const text = makeText(
      base,
      { text: 'Bonne nuit', font: 'lora', size: 40, weight: 400, italic: false, align: 'left' },
      { x: 200, y: 100 },
    );
    const { engine, box, doc } = mount({ document: plus(base, text) });
    act(() => engine().emit(l => l.selection?.([text.id])));
    fireEvent.click(screen.getByRole('button', { name: 'Texte riche' }));
    expect(doc().layers[1]).toMatchObject({ id: text.id, kind: 'rich' });
    expect(box()).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Terminé' }));
    fireEvent.click(screen.getByRole('button', { name: 'Texte simple' }));
    expect(doc().layers[1]).toMatchObject({ id: text.id, kind: 'text', text: 'Bonne nuit', font: 'lora' });
  });
});

describe('in a compact bar (a narrow panel)', () => {
  test("« Écrire » stays in the bar; « Texte simple » behind its « ⋯ », no vertical alignment (it is in the box's tools)", () => {
    const made = withRich();
    const store = storeOf(made.document, RICH_PROFILE);
    store.setState({ host: { ...store.getState().host, rich: plugin() } });
    render(
      <EditorContext value={store}>
        <RichOptions one={made.rich} compact />
      </EditorContext>,
    );
    expect(screen.getByRole('button', { name: 'Écrire' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Texte simple' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Autres réglages' }));
    const more = screen.getByRole('group', { name: 'Autres réglages' });
    expect(within(more).getByRole('button', { name: 'Texte simple' })).toBeTruthy();
    expect(within(more).queryByRole('button', { name: 'Au milieu' })).toBeNull();
  });
});

describe('without the rich text', () => {
  test('no host plug-in, or a profile without it: a double click opens nothing, no picture asked', () => {
    const { open, box } = mount({ rich: null });
    open();
    expect(box()).toBeNull();
    const rich = plugin();
    const second = mount({ profile: FULL_PROFILE, rich });
    second.open();
    expect(second.box()).toBeNull();
    expect(rich.picture).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('button', { name: 'Écrire' })).toHaveLength(0);
  });
});
