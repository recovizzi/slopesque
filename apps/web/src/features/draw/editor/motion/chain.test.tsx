// @vitest-environment happy-dom
// « Enchaîner » (spec « Évolution : enchaîner »): the banner's button opens « Enchaîner une évolution », the passage
// before's length proposed; 10 frames after the « Fin » of a 10-frame ballon add 10 frames to the strip, the steps
// « Début | 2 | Fin », the editor on the new « Fin »; one step; the length in seconds (its unit clicked: converted at
// the evolution's rate, recalled beside it); greyed at 8 steps with its reason.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { framesOf, FULL_PROFILE } from '@slopesque/draw';
import { afterEach, describe, expect, test } from 'vitest';
import { EditorContext } from '../store/context';
import { frameIndexOf, levelDoc } from '../store/levels';
import { storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { chainWords } from './ChainWindow';
import { MotionParts } from './MotionParts';

afterEach(cleanup);

function ballon() {
  const e = evolving(10);
  const store = storeOf(e.doc, FULL_PROFILE);
  store.getState().select([e.id]);
  store.getState().set({ frame: e.frames[9], frameKeys: { a: e.frames[9], b: e.frames[9] } });
  render(
    <EditorContext value={store}>
      <MotionParts compact={false} />
    </EditorContext>,
  );
  return { ...e, store };
}

const bar = () => screen.getByRole('toolbar', { name: /^Évolution de / });

describe('« Enchaîner »', () => {
  test('the window: the passage before’s length; 10 more frames; the steps Début, 2, Fin; one step', () => {
    const { store, id } = ballon();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }));
    const dialog = screen.getByRole('dialog', { name: 'Enchaîner une évolution' });
    const count = within(dialog).getByRole('textbox', { name: 'Longueur du passage' }) as HTMLInputElement;
    expect(count.value).toBe('9');
    expect(within(dialog).getByRole('button', { name: 'Unité : images — passer en s' })).toBeTruthy();
    fireEvent.change(count, { target: { value: '10' } });
    expect(dialog.textContent).toContain('Images 10 → 20 : 10 images ajoutées à la fin de la frise');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enchaîner' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const s = store.getState();
    expect(framesOf(levelDoc(s))).toHaveLength(20);
    expect(frameIndexOf(s)).toBe(19);
    const steps = within(bar()).getByRole('group', { name: 'Étapes' });
    expect(
      within(steps)
        .getAllByRole('button')
        .map(b => b.textContent),
    ).toEqual(['◆ Début', '2', 'Fin ◆']);
    act(() => store.getState().undo());
    expect(framesOf(levelDoc(store.getState()))).toHaveLength(10);
    expect(levelDoc(store.getState()).layers.find(l => l.id === id)!.motion!.keys).toHaveLength(2);
  });

  test('in seconds: the unit clicked converts at the evolution’s rate, recalled and not changed', () => {
    const { store } = ballon();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }));
    const dialog = screen.getByRole('dialog', { name: 'Enchaîner une évolution' });
    const field = within(dialog).getByRole('textbox', { name: 'Longueur du passage' }) as HTMLInputElement;
    expect(within(dialog).getByText('10 images/s')).toBeTruthy(); // the Fin's 100 ms frames
    expect(within(dialog).queryByRole('group', { name: /images par seconde/ })).toBeNull(); // no rate to choose
    fireEvent.change(field, { target: { value: '20' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Unité : images/ }));
    expect(field.value).toBe('2');
    expect(within(dialog).getByRole('button', { name: 'Unité : s — passer en images' }).textContent).toBe('s');
    fireEvent.change(field, { target: { value: '0,5' } });
    expect(dialog.textContent).toContain('Images 10 → 15');
    fireEvent.change(field, { target: { value: '999' } });
    expect(within(dialog).getByText(/^De 0,1 à/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Unité : s/ }));
    expect(Number(field.value)).toBeGreaterThan(10); // clamped to what still fits
    fireEvent.change(field, { target: { value: '5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enchaîner' }));
    expect(framesOf(levelDoc(store.getState()))).toHaveLength(15);
  });

  test('greyed at 8 steps, with its reason', () => {
    const { store, id } = ballon();
    for (let k = 0; k < 6; k++) {
      fireEvent.click(within(bar()).getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Enchaîner' }));
    }
    expect(levelDoc(store.getState()).layers.find(l => l.id === id)!.motion!.keys).toHaveLength(8);
    const button = within(bar()).getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' });
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('data-tip')).toMatch(/8/);
  });

  test('the words: the frames used, those added', () => {
    expect(chainWords(9, 6, 14)).toBe('Images 10 → 16');
    expect(chainWords(9, 1, 0)).toBe('Images 10 → 11 : 1 image ajoutée à la fin de la frise');
  });
});
