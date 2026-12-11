// @vitest-environment happy-dom
// A text's mode in the banner (spec « Évolution : le texte », « Évolution : le bandeau et les étapes », add-draw-motion
// decision 41): in a full row, « Texte : Automatique (Compteur) ▾ » beside the ease; in a compact one (narrow, low, or
// a full row too wide for its place: oneRow.ts, which counts the mode's words), no « Texte ▾ » on the row — the mode
// is a section of the passage's « ▾ » menu, its value ticked, reached with the arrows. happy-dom lays nothing out: the
// widths are given, as in oneRow.test.tsx.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { FULL_PROFILE, makeText, startMotion, translateLayers, type DrawDocument } from '@slopesque/draw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EditorContext } from '../store/context';
import { frameDoc, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { animatedDoc } from '../test/anim';
import { plus, storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { Banner } from './Banner';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

function shown(store: EditorStore, compact: boolean) {
  render(
    <EditorContext value={store}>
      <Banner compact={compact} />
    </EditorContext>,
  );
}

/** The score chosen, its banner shown. */
function scoreBanner(compact: boolean) {
  const { doc, id } = score();
  const store = storeOf(doc);
  store.getState().select([id]);
  shown(store, compact);
  return { store, id };
}

/** The ballon (a shape) evolving, chosen on its Fin; its banner shown. */
function ballonBanner(compact: boolean) {
  const e = evolving(10);
  const store = storeOf(e.doc, FULL_PROFILE);
  store.getState().select([e.id]);
  store.getState().set({ frame: e.frames[9], frameKeys: { a: e.frames[9], b: e.frames[9] } });
  store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 180, 0));
  shown(store, compact);
}

const bar = () => screen.getByRole('toolbar', { name: /^Évolution de / });
const modeOf = (store: EditorStore, id: string) => {
  const pose = levelDoc(store.getState()).layers.find(l => l.id === id)!.motion!.keys[0].pose;
  return pose.kind === 'text' ? pose.mode : null;
};
const openPassage = () => {
  fireEvent.click(within(bar()).getByRole('button', { name: /^Amorti : / }));
  return screen.getByRole('menu', { name: 'Passage' });
};

describe('a text’s mode in a full row', () => {
  test('« Texte : Automatique (Compteur) »; Machine à écrire chosen, one step', () => {
    const { store, id } = scoreBanner(false);
    fireEvent.click(within(bar()).getByRole('button', { name: 'Texte : Automatique (Compteur)' }));
    expect(screen.getByRole('menuitemradio', { name: 'Compteur' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Machine à écrire' }));
    expect(modeOf(store, id)).toBe('type');
    expect(store.getState().history.past).toHaveLength(1);
    expect(within(bar()).getByRole('button', { name: 'Texte : Machine à écrire' })).toBeTruthy();
  });

  test('the passage’s menu holds no mode: it is on the row', () => {
    scoreBanner(false);
    expect(within(openPassage()).queryByRole('group', { name: 'Texte' })).toBeNull();
  });
});

describe('a text’s mode in a compact row', () => {
  test('no « Texte ▾ » on the row; the « ▾ » menu holds the mode, its value ticked; chosen, one step', () => {
    const { store, id } = scoreBanner(true);
    expect(within(bar()).queryByRole('button', { name: /^Texte/ })).toBeNull();
    expect(within(bar()).queryByText(/^Texte/)).toBeNull();
    let section = within(openPassage()).getByRole('group', { name: 'Texte' });
    const items = within(section).getAllByRole('menuitemradio');
    expect(items.map(i => i.textContent)).toEqual([
      'Automatique (Compteur)',
      'Compteur',
      'Machine à écrire',
      'Fondu',
      'Brouillage',
    ]);
    expect(items.map(i => i.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false', 'false']);
    fireEvent.click(within(section).getByRole('menuitemradio', { name: 'Machine à écrire' }));
    expect(modeOf(store, id)).toBe('type');
    expect(store.getState().history.past).toHaveLength(1);
    expect(screen.queryByRole('menu', { name: 'Passage' })).toBeNull();
    section = within(openPassage()).getByRole('group', { name: 'Texte' });
    expect(within(section).getByRole('menuitemradio', { name: 'Machine à écrire' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  test('the keyboard reaches it: End on the menu focuses its last mode', () => {
    scoreBanner(true);
    const menu = openPassage();
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement?.textContent).toBe('Brouillage');
  });

  test('a shape’s « ▾ » menu has no mode', () => {
    ballonBanner(true);
    expect(within(openPassage()).queryByRole('group', { name: 'Texte' })).toBeNull();
  });
});

/** A ResizeObserver that a test fires, as a browser does when the place changes size. */
class FakeResizeObserver implements ResizeObserver {
  static all: FakeResizeObserver[] = [];
  constructor(private readonly cb: ResizeObserverCallback) {
    FakeResizeObserver.all.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  static fire() {
    for (const ro of FakeResizeObserver.all) ro.cb([], ro);
  }
}

describe('the fit counts the mode', () => {
  /** The place `room` px wide; an item of the row 8 px a character of its words, 24 px more. */
  function layout(room: number) {
    FakeResizeObserver.all = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const width = this.classList.contains('draw-banner-place') ? room : (this.textContent ?? '').length * 8 + 24;
      return DOMRect.fromRect({ width, height: 30 });
    });
  }

  test('a room that holds a shape’s full row: a text’s, its mode’s words with it, goes compact — the mode in « ▾ »', async () => {
    layout(450);
    ballonBanner(false);
    await act(async () => FakeResizeObserver.fire());
    expect(bar().dataset.full).toBe('true');
    expect(within(bar()).getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).textContent).toBe(
      'Enchaîner',
    );
    cleanup();
    vi.restoreAllMocks();
    layout(450);
    scoreBanner(false);
    expect(within(bar()).getByRole('button', { name: 'Texte : Automatique (Compteur)' })).toBeTruthy();
    await act(async () => FakeResizeObserver.fire());
    expect(bar().dataset.full).toBe('false');
    expect(within(bar()).queryByRole('button', { name: /^Texte/ })).toBeNull();
    expect(within(openPassage()).getByRole('group', { name: 'Texte' })).toBeTruthy();
  });
});
