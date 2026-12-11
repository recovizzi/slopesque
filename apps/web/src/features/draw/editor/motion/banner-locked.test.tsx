// @vitest-environment happy-dom
// A locked layer that evolves (spec « Évolution : le menu du calque »: « Un calque verrouillé grise ces entrées
// (« Calque verrouillé ») » — and « le ✕ du bandeau fait la même chose » as « Retirer l'évolution »): the banner's
// controls that would change the evolution are greyed with that reason, never offered and silently refused.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { setLocked, translateLayers } from '@slopesque/draw';
import { afterEach, describe, expect, test } from 'vitest';
import { EditorContext } from '../store/context';
import { frameDoc, rootDoc } from '../store/levels';
import { storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { Banner } from './Banner';
import { setPassageOf } from './start';

afterEach(cleanup);

/** The ballon evolving from frame 1 to 10 (its Fin moved), then locked; chosen, on the Fin, the banner shown. */
function lockedBallon() {
  const e = evolving(10);
  const store = storeOf(e.doc);
  store.getState().select([e.id]);
  store.getState().set({ frame: e.frames[9], frameKeys: { a: e.frames[9], b: e.frames[9] } });
  store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 180, 0));
  store.getState().apply(setLocked(frameDoc(store.getState()), e.id, true));
  render(
    <EditorContext value={store}>
      <Banner compact={false} />
    </EditorContext>,
  );
  return { ...e, store, bar: screen.getByRole('toolbar', { name: /^Évolution de / }) };
}

describe('the banner of a locked evolving layer', () => {
  test('its ✕ is greyed « Calque verrouillé » (as the menu’s « Retirer l’évolution »)', () => {
    const { store, bar } = lockedBallon();
    const x = within(bar).getByRole('button', { name: /^Retirer l’évolution/ });
    const before = rootDoc(store.getState());
    fireEvent.click(x);
    const refusedWithWords = rootDoc(store.getState()) === before && store.getState().notice !== null;
    expect(x.hasAttribute('disabled') || refusedWithWords).toBe(true);
    if (x.hasAttribute('disabled'))
      expect(`${x.getAttribute('title') ?? ''} ${x.getAttribute('data-tip') ?? ''}`).toMatch(/Calque verrouillé/);
  });

  test('its ease is not offered as if it could change (greyed, or refused with a reason)', () => {
    const { store, bar } = lockedBallon();
    const ease = within(bar).getByRole('button', { name: /^Amorti/ });
    if (ease.hasAttribute('disabled')) return;
    fireEvent.click(ease);
    const slower = screen.getByRole('menuitemradio', { name: 'Ralentit' });
    const before = rootDoc(store.getState());
    fireEvent.click(slower);
    const refusedWithWords = rootDoc(store.getState()) === before && store.getState().notice !== null;
    expect(slower.getAttribute('aria-disabled') === 'true' || refusedWithWords).toBe(true);
  });

  test('a refused ease change leaves the next evolution’s ease alone', () => {
    const { store, id } = lockedBallon();
    const before = rootDoc(store.getState());
    const ease = store.getState().lastEase;
    setPassageOf(store, id, 0, { ease: 'back' });
    expect(rootDoc(store.getState())).toBe(before);
    expect(store.getState().lastEase).toBe(ease);
  });
});
