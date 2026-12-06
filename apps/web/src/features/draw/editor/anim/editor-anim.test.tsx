// @vitest-environment happy-dom
// The animation in the editor: the strip only in an animated document (« Animer » in a still one), the strip's keys
// while the editor has the focus (Entrée on a button stays the button's), the layers' frames entries per profile.
import { FULL_PROFILE, makeText, type DrawDocument, type EditorProfile } from '@slopesque/draw';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { animated } from '../test/anim';
import { plus, withRects } from '../test/docs';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('../DrawEditor');
const { fakeKit } = await import('../test/fake-engine');

afterEach(cleanup);

function mount(document: DrawDocument, profile: EditorProfile = FULL_PROFILE) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const view = render(
    <DrawEditor profile={profile} document={document} blobs={new Map()} onChange={onChange} onClose={() => {}} />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  const strip = () => screen.queryByRole('region', { name: 'Frise des images' });
  return { root, strip, onChange };
}

describe('the strip in the editor', () => {
  test('only in an animated document; « Animer » only in a still one', () => {
    const still = mount(withRects(1));
    expect(still.strip()).toBeNull();
    expect(still.root.classList.contains('has-strip')).toBe(false);
    cleanup();
    const anim = mount(animated(3));
    expect(anim.strip()).toBeTruthy();
    expect(anim.root.classList.contains('has-strip')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Animer' })).toBeNull();
  });

  test('« Animer » brings the strip, the animated layer chosen', () => {
    const small = withRects(1);
    const { strip } = mount({ ...small, canvas: { ...small.canvas, width: 600, height: 400 } });
    fireEvent.click(screen.getByRole('button', { name: 'Animer' }));
    expect(strip()).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Animation/ }).getAttribute('aria-pressed')).toBe('true');
  });

  test('no « Animer » for a profile without animation', () => {
    mount(withRects(1), { ...FULL_PROFILE, animation: null });
    expect(screen.queryByRole('button', { name: 'Animer' })).toBeNull();
  });

  test('« , » « . » Début Fin and Entrée on the editor; Entrée on a button is the button’s', () => {
    const { root, strip } = mount(animated(4));
    const count = () => within(strip()!).getByText(/\d+ \/ 4/).textContent;
    fireEvent.keyDown(root, { key: '.' });
    expect(count()).toBe('2 / 4');
    fireEvent.keyDown(root, { key: ',' });
    fireEvent.keyDown(root, { key: ',' });
    expect(count()).toBe('4 / 4');
    fireEvent.keyDown(root, { key: 'Home' });
    expect(count()).toBe('1 / 4');
    fireEvent.keyDown(root, { key: 'End' });
    expect(count()).toBe('4 / 4');
    const onion = within(strip()!).getByRole('button', { name: 'Pelure d’oignon' });
    fireEvent.keyDown(onion, { key: 'Enter' });
    expect(within(strip()!).queryByRole('button', { name: 'Pause (Entrée)' })).toBeNull();
    fireEvent.keyDown(root, { key: 'Enter' });
    expect(within(strip()!).getByRole('button', { name: 'Pause (Entrée)' })).toBeTruthy();
  });

  test('a still document: the strip’s keys do nothing (and are not taken)', () => {
    const { root, onChange } = mount(withRects(1));
    const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    root.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('a layer’s frames entries', () => {
  const withText = (doc: DrawDocument) =>
    plus(
      doc,
      makeText(
        doc,
        { text: 'LOL', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
        { x: 100, y: 100 },
      ),
    );
  const rowOf = (name: string) => screen.getAllByText(name).flatMap(e => e.closest('li') ?? [])[0];
  const openMenu = (name: string) => {
    const row = rowOf(name);
    fireEvent.click(within(row).getByRole('button', { name: 'Actions du calque' }));
    return screen.getByRole('menu', { name: `Calque ${name}` });
  };

  test('in an animated project: visible on the selection, mixed into the animation; its span bar', () => {
    const doc = withText(animated(3));
    mount(doc);
    const name = doc.layers[1].name;
    const menu = openMenu(name);
    const visible = within(menu).getByRole('menuitemradio', { name: 'Visible sur l’image 1' });
    expect(visible.getAttribute('aria-checked')).toBe('false');
    expect(within(menu).getByRole('menuitem', { name: 'Mixer dans l’animation (image 1)' })).toBeTruthy();
    expect(within(menu).queryByRole('menuitem', { name: 'Mixer dans toutes les images' })).toBeNull();
    fireEvent.click(visible);
    expect(screen.queryByRole('menu', { name: `Calque ${name}` })).toBeNull();
    const row = rowOf(name);
    expect(within(row).getByRole('button', { name: 'Première image du calque : 1' })).toBeTruthy();
    expect(within(row).getByRole('button', { name: 'Dernière image du calque : 1' })).toBeTruthy();
  });

  test('« Mixer dans l’animation » on the scope: « Toutes » reaches every frame; one frame offers « Aussi sur »', () => {
    const doc = withText(animated(3));
    mount(doc);
    const name = doc.layers[1].name;
    const strip = screen.getByRole('region', { name: 'Frise des images' });
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Toutes' })); // the scope, at the head of the « ⋯ »
    fireEvent.keyDown(screen.getByRole('menu', { name: 'Actions sur les images' }), { key: 'Escape' });
    fireEvent.click(
      within(openMenu(name)).getByRole('menuitem', { name: 'Mixer dans l’animation (toutes les images)' }),
    );
    expect(screen.queryAllByText(name)).toHaveLength(0); // out of the list
    expect(screen.queryByRole('group', { name: 'Aussi sur' })).toBeNull(); // every frame has it
  });

  test('« Mixer dans l’animation » on one frame: « Aussi sur » offers « toutes »', () => {
    const doc = withText(animated(3));
    mount(doc);
    const name = doc.layers[1].name;
    fireEvent.click(within(openMenu(name)).getByRole('menuitem', { name: 'Mixer dans l’animation (image 1)' }));
    const chip = screen.getByRole('group', { name: 'Aussi sur' });
    fireEvent.click(within(chip).getByRole('button', { name: 'toutes' }));
    expect(screen.queryByRole('group', { name: 'Aussi sur' })).toBeNull();
    expect(screen.getAllByRole('status').map(e => e.textContent)).toContain('2 images');
  });

  test('none in a still project', () => {
    const doc = withText(withRects(1));
    mount(doc);
    const menu = openMenu(doc.layers[1].name);
    expect(within(menu).queryByRole('menuitemradio', { name: /^Visible sur/ })).toBeNull();
  });
});
