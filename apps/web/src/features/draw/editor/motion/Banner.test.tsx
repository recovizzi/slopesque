// @vitest-environment happy-dom
// The banner (spec « Évolution : le bandeau et les étapes », « le texte », « le sens de la rotation », « modifier entre
// deux étapes »): the steps pressed where the playhead is and taking it there, the passage's ease (« Ralentit »
// remembered), its sense and turns, a text's mode, ✕ keeping the current frame's state; a step put by an edit between
// two shown at once.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  FULL_PROFILE,
  makeText,
  startMotion,
  translateLayers,
  type DrawDocument,
  type EditorProfile,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { EditorContext } from '../store/context';
import { frameDoc, frameIndexOf, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { animatedDoc } from '../test/anim';
import { plus, storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { Banner } from './Banner';

const on = (store: EditorStore, frame: string) =>
  act(() => store.getState().set({ frame, frameKeys: { a: frame, b: frame } }));

/** The ballon evolving from frame 1 to 10, chosen, the editor on the Fin; the banner shown. */
function ballon(profile: EditorProfile = FULL_PROFILE, compact = false) {
  const e = evolving(10);
  const store = storeOf(e.doc, profile);
  store.getState().select([e.id]);
  store.getState().set({ frame: e.frames[9], frameKeys: { a: e.frames[9], b: e.frames[9] } });
  store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 180, 0));
  render(
    <EditorContext value={store}>
      <Banner compact={compact} />
    </EditorContext>,
  );
  return { ...e, store };
}

const bar = () => screen.getByRole('toolbar', { name: /^Évolution de / });
const keyOf = (store: EditorStore, id: string, k = 0) =>
  levelDoc(store.getState()).layers.find(l => l.id === id)!.motion!.keys[k];

describe('the banner', () => {
  test('« ◆ Début | Fin ◆ · Régulière ▾ · ✕ », the Fin pressed; Début takes the playhead there', () => {
    const { store, frames } = ballon();
    const steps = within(bar()).getByRole('group', { name: 'Étapes' });
    const [start, end] = within(steps).getAllByRole('button');
    expect(start.textContent).toBe('◆ Début');
    expect(end.textContent).toBe('Fin ◆');
    expect(end.getAttribute('aria-pressed')).toBe('true');
    expect(within(bar()).getByRole('button', { name: 'Amorti : Régulière' })).toBeTruthy();
    fireEvent.click(start);
    expect(store.getState().frame).toBe(frames[0]);
    expect(start.getAttribute('aria-pressed')).toBe('true');
  });

  test('« Ralentit » chosen: the passage eases out, the next evolution starts so', () => {
    const { store, id } = ballon();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Amorti : Régulière' }));
    const menu = screen.getByRole('menu', { name: 'Passage' });
    expect(
      within(within(menu).getByRole('group', { name: 'Amorti de toute l’évolution' }))
        .getAllByRole('menuitemradio')
        .map(i => i.textContent),
    ).toEqual(['Douce', 'Régulière', 'Accélère', 'Ralentit', 'Rebond', 'D’un coup']);
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Ralentit' }));
    expect(keyOf(store, id).ease).toBe('out');
    expect(store.getState().lastEase).toBe('out');
    expect(screen.queryByRole('menu', { name: 'Passage' })).toBeNull();
    expect(within(bar()).getByRole('button', { name: 'Amorti : Ralentit' })).toBeTruthy();
  });

  test('one ease for the whole evolution: a stored one says its first passage’s; chosen on any, every step has it', () => {
    const { store, id, frames } = ballon();
    const view = levelDoc(store.getState());
    const motion = view.layers.find(l => l.id === id)!.motion!;
    const keys = [
      { ...motion.keys[0], ease: 'out' as const },
      { ...motion.keys[1], frame: frames[5], ease: 'back' as const },
      { ...motion.keys[1], ease: 'in' as const },
    ];
    act(() => {
      store
        .getState()
        .apply(
          { ...view, layers: view.layers.map(l => (l.id === id ? { ...l, motion: { ...motion, keys } } : l)) },
          { on: 'level' },
        );
    });
    for (const f of [frames[0], frames[5], frames[7], frames[9]]) {
      on(store, f);
      expect(within(bar()).getByRole('button', { name: 'Amorti : Ralentit' })).toBeTruthy();
    }
    fireEvent.click(within(bar()).getByRole('button', { name: 'Amorti : Ralentit' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Accélère' }));
    expect([0, 1, 2].map(k => keyOf(store, id, k).ease)).toEqual(['in', 'in', 'in']);
  });

  test('Sens and Tours: one step each', () => {
    const { store, id } = ballon();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Amorti : Régulière' }));
    const menu = screen.getByRole('menu', { name: 'Passage' });
    expect(within(menu).getByRole('group', { name: 'Rotation de ce passage' })).toBeTruthy();
    expect(within(menu).getByRole('menuitemradio', { name: 'horaire' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'antihoraire' }));
    expect(keyOf(store, id).spin).toBe('ccw');
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Un tour de plus' }));
    expect(keyOf(store, id).turns).toBe(1);
    expect(within(menu).getByRole('status').textContent).toBe('1');
    expect(store.getState().history.past).toHaveLength(3);
  });

  test('✕: the evolution gone, the current frame’s state kept; Annuler brings it back', () => {
    const { store, id, frames } = ballon();
    on(store, frames[9]);
    fireEvent.click(within(bar()).getByRole('button', { name: /^Retirer l’évolution/ }));
    const l = levelDoc(store.getState()).layers.find(x => x.id === id)!;
    expect(l.motion).toBeNull();
    expect(l.t.x).toBe(280);
    expect(screen.queryByRole('toolbar', { name: /^Évolution de / })).toBeNull();
    act(() => store.getState().undo());
    expect(bar()).toBeTruthy();
  });

  test('compact: the ease by its curve only; hidden while playing and without evolutions in the profile', () => {
    const { store } = ballon(FULL_PROFILE, true);
    const ease = within(bar()).getByRole('button', { name: 'Amorti : Régulière' });
    expect(ease.textContent).toBe('');
    expect(ease.querySelector('svg.draw-ease-curve')).toBeTruthy();
    act(() => store.getState().set({ playing: true }));
    expect(screen.queryByRole('toolbar', { name: /^Évolution de / })).toBeNull();
    cleanup();
    ballon({ ...FULL_PROFILE, animation: { ...FULL_PROFILE.animation!, evolution: false } });
    expect(screen.queryByRole('toolbar', { name: /^Évolution de / })).toBeNull();
  });

  test('more than four steps: « ‹ Étape 2/5 › »', () => {
    const { store, id, frames } = ballon();
    const view = levelDoc(store.getState());
    const motion = view.layers.find(l => l.id === id)!.motion!;
    const keys = [0, 2, 4, 6, 9].map(i => ({ ...motion.keys[0], frame: frames[i] }));
    act(() => {
      store
        .getState()
        .apply(
          { ...view, layers: view.layers.map(l => (l.id === id ? { ...l, motion: { ...motion, keys } } : l)) },
          { on: 'level' },
        );
    });
    on(store, frames[2]);
    expect(within(bar()).getByRole('button', { name: 'Étape 2/5' })).toBeTruthy();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Étape d’après' }));
    expect(frameIndexOf(store.getState())).toBe(4);
  });
});

/** « Score : 0 » evolving into « Score : 100 » over 20 frames. */
function score(): { doc: DrawDocument; id: string } {
  let doc = animatedDoc(20);
  const t = makeText(
    doc,
    { text: 'Score : 0', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
    { x: 200, y: 200 },
  );
  doc = plus(doc, t);
  const frames = doc.timeline!.frames.map(f => f.id);
  const r = startMotion(doc, t.id, frames[0], frames[19], 'linear', FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  const motion = r.doc.layers.find(l => l.id === t.id)!.motion!;
  const end = motion.keys[1];
  if (end.pose.kind !== 'text') throw new Error('a text');
  const keys = [motion.keys[0], { ...end, pose: { ...end.pose, text: 'Score : 100' } }];
  return {
    doc: { ...r.doc, layers: r.doc.layers.map(l => (l.id === t.id ? { ...l, motion: { ...motion, keys } } : l)) },
    id: t.id,
  };
}

describe('a text’s mode', () => {
  test('« Texte : Automatique (Compteur) »; Machine à écrire chosen, one step', () => {
    const { doc, id } = score();
    const store = storeOf(doc);
    store.getState().select([id]);
    render(
      <EditorContext value={store}>
        <Banner compact={false} />
      </EditorContext>,
    );
    fireEvent.click(within(bar()).getByRole('button', { name: 'Texte : Automatique (Compteur)' }));
    expect(screen.getByRole('menuitemradio', { name: 'Compteur' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Machine à écrire' }));
    expect(keyOf(store, id).pose).toMatchObject({ mode: 'type' });
    expect(within(bar()).getByRole('button', { name: 'Texte : Machine à écrire' })).toBeTruthy();
  });
});

describe('an edit between two steps', () => {
  test('a colour changed on frame 5 puts a step there: « Début », « 2 » pressed, « Fin »; no notice', () => {
    const { store, id, frames } = ballon();
    on(store, frames[4]);
    const view = frameDoc(store.getState());
    act(() => {
      store.getState().apply({ ...view, layers: view.layers.map(l => (l.id === id ? { ...l, fill: '#00ff00' } : l)) });
    });
    const steps = within(bar()).getByRole('group', { name: 'Étapes' });
    const buttons = within(steps).getAllByRole('button');
    expect(buttons.map(b => b.textContent)).toEqual(['◆ Début', '2', 'Fin ◆']);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(store.getState().notice).toBeNull();
    expect(keyOf(store, id, 1).frame).toBe(frames[4]);
  });
});
