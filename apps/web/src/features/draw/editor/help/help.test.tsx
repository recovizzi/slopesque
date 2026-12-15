// @vitest-environment happy-dom
// The help: its sections follow the profile (the tools of the registry, the parts it has), the shortcuts are generated
// from the registry and the editor's commands and held to what the editor does with a key, the examples are drawn.
import { cleanup, render, screen, within } from '@testing-library/react';
import { FULL_PROFILE, type EditorProfile } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { commandFor } from '../keys';
import { HelpWindow } from '../overlay/HelpWindow';
import { EditorContext } from '../store/context';
import { storeOf, blank } from '../test/docs';
import { toolsFor } from '../tools/registry';
import { Combines, EraserExample, MixExample, PointKinds, RangeExample } from './figures';
import { EasesExample, SpinExample, TrajectoryExample } from './motion-figures';
import { KEYMAP } from '../keymap';
import { shortcutGroups } from './shortcuts';

const BARE: EditorProfile = {
  ...FULL_PROFILE,
  tools: ['select'],
  grid: false,
  animation: null,
  mix: { vector: false, booleans: false, raster: false },
  effects: [],
};

function open(profile: EditorProfile, help: boolean | 'keys' = true) {
  const store = storeOf(blank(), profile);
  store.getState().set({ help });
  render(
    <EditorContext value={store}>
      <HelpWindow tools={toolsFor(profile)} saves />
    </EditorContext>,
  );
  return within(screen.getByRole('dialog', { name: 'Dessin — l’aide' }));
}
const titles = (w: ReturnType<typeof open>) => w.getAllByRole('heading', { level: 3 }).map(h => h.textContent);

describe('the sections', () => {
  test('the principle, a section per tool of the profile, the parts it has, the shortcuts', () => {
    const w = open(FULL_PROFILE);
    const t = titles(w);
    expect(t[0]).toBe('Le principe');
    expect(w.getByText(/les 10 derniers restent avec le dessin/)).toBeTruthy();
    expect(w.getByText('Enregistrer tout de suite')).toBeTruthy(); // the host saves (`saves`)
    for (const name of ['Sélection', 'Formes', 'Main', 'Loupe']) expect(t).toContain(name);
    for (const name of [
      'Les calques',
      'Mixer, combiner, pixelliser',
      'Couleurs et effets',
      'La grille et les repères',
      'L’animation',
    ])
      expect(t).toContain(name);
    expect(t.at(-1)).toBe('Raccourcis clavier');
  });

  test('only the tools and the parts of the profile', () => {
    const t = titles(open(BARE));
    expect(t).toContain('Sélection');
    for (const gone of ['Formes', 'Main', 'La grille et les repères', 'L’animation']) expect(t).not.toContain(gone);
    const w = within(document.body);
    expect(w.queryByText(/Combiner/)).toBeNull();
  });

  test('L’évolution: after the animation, with its eases, its sense and the edits between two steps', () => {
    const w = open(FULL_PROFILE);
    const t = titles(w);
    expect(t.indexOf('L’évolution')).toBe(t.indexOf('L’animation') + 1);
    for (const word of ['Douce', 'Régulière', 'Accélère', 'Ralentit', 'Rebond', 'D’un coup'])
      expect(w.getByText(word, { selector: 'figcaption' })).toBeTruthy();
    expect(w.getByText(/pose une étape/)).toBeTruthy();
    expect(w.getByText(/Déplacer toute l’évolution/)).toBeTruthy();
    expect(w.getByText(/Sens horaire/)).toBeTruthy();
    expect(w.getByText(/Plusieurs calques choisis évoluent ensemble/)).toBeTruthy();
    expect(w.getByText(/Texte : Automatique \(Compteur\)/)).toBeTruthy();
    expect(w.queryByText(/(?<!\p{L})clés?(?!\p{L})/u)).toBeNull(); // a step is never called a key
  });

  test('no evolution in a profile without it', () => {
    const p = FULL_PROFILE.animation;
    if (!p) throw new Error('the full profile animates');
    const t = titles(open({ ...FULL_PROFILE, animation: { ...p, evolution: false } }));
    expect(t).toContain('L’animation');
    expect(t).not.toContain('L’évolution');
  });

  test('« Mixer » and « Mixer dans l’animation » told apart: an evolution kept when mixed, mixed into all its frames', () => {
    open(FULL_PROFILE);
    const text = screen.getByRole('dialog', { name: 'Dessin — l’aide' }).textContent ?? '';
    expect(text).toContain('une évolution y est gardée en entier, mais ne se modifie plus comme une évolution');
    expect(text).toContain('À ne pas confondre avec « Mixer dans l’animation »');
    expect(text).toContain('un calque qui évolue y est dessiné sur toutes les images de son évolution');
    expect(text).toContain('Rien à voir avec Mixer (Ctrl+E, section Calque)');
    expect(text).toContain('garde toute l’évolution, figée image par image');
  });

  test('the theme button has its line in « Le principe »', () => {
    expect(open(BARE).getByText(/le choix reste sur cet appareil/)).toBeTruthy();
  });

  test('the tool’s own text and keys come from the registry', () => {
    const w = open(FULL_PROFILE);
    expect(w.getAllByText('Maj+L').length).toBeGreaterThan(0);
    expect(w.getAllByText(/Ctrl : sans aimantation/).length).toBeGreaterThan(1); // Formes, Plume
  });

  test('nothing when closed', () => {
    const store = storeOf(blank());
    render(
      <EditorContext value={store}>
        <HelpWindow tools={toolsFor(FULL_PROFILE)} saves={false} />
      </EditorContext>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the shortcuts', () => {
  const rows = (p: EditorProfile) => shortcutGroups(p, toolsFor(p)).flatMap(g => g.rows.map(r => r.keys));

  test('the tools’ keys come from the registry, one row per key', () => {
    const tools = shortcutGroups(FULL_PROFILE, toolsFor(FULL_PROFILE))[0];
    expect(tools.title).toBe('Outils');
    expect(tools.rows.map(r => r.keys)).toEqual(expect.arrayContaining(['V', 'U', 'R', 'O', 'L', 'Maj+L', 'H', 'Z']));
    expect(rows(BARE)).toContain('V');
    expect(rows(BARE)).not.toContain('U');
  });

  test('the grid’s and the animation’s keys only with their profile', () => {
    expect(rows(FULL_PROFILE)).toEqual(expect.arrayContaining(['Ctrl+’', 'Entrée']));
    expect(rows(BARE)).not.toContain('Ctrl+’');
    expect(rows(BARE)).not.toContain('Entrée');
    expect(rows(BARE)).not.toContain('Ctrl+E');
  });

  test('the arrows’ step in the profile’s unit: Dessin’s pixel, a book’s millimetre, a step of several', () => {
    const arrows = (p: EditorProfile) =>
      shortcutGroups(p, toolsFor(p))
        .flatMap(g => g.rows)
        .find(r => r.keys.startsWith('Flèches'));
    expect(arrows(FULL_PROFILE)).toEqual({ keys: 'Flèches (Maj : 10 px)', label: 'Déplacer d’un pixel' });
    const mm = 300 / 25.4;
    const book = { ...FULL_PROFILE, nudge: { step: mm, far: 10 * mm, unit: { name: 'mm' as const, px: mm } } };
    expect(arrows(book)).toEqual({ keys: 'Flèches (Maj : 10 mm)', label: 'Déplacer d’un millimètre' });
    const two = { ...FULL_PROFILE, nudge: { step: 2, far: 25, unit: { name: 'px' as const, px: 1 } } };
    expect(arrows(two)).toEqual({ keys: 'Flèches (Maj : 25 px)', label: 'Déplacer de 2 px' });
    const w = open(book);
    expect(w.getByText('Flèches (Maj : 10 mm)')).toBeTruthy();
    expect(w.getByText('Déplacer d’un millimètre')).toBeTruthy();
    expect(w.getByText(/Les flèches déplacent d’un millimètre \(Maj : de 10 mm\)\./)).toBeTruthy();
    cleanup();
    expect(open(FULL_PROFILE).getByText(/Les flèches déplacent d’un pixel \(Maj : de 10 px\)\./)).toBeTruthy();
  });

  test('Ctrl+S only when the host saves', () => {
    expect(rows(FULL_PROFILE)).not.toContain('Ctrl+S');
    expect(shortcutGroups(FULL_PROFILE, toolsFor(FULL_PROFILE), true).flatMap(g => g.rows.map(r => r.keys))).toContain(
      'Ctrl+S',
    );
  });

  test('every listed key that has a binding is one the editor answers', () => {
    const tools = toolsFor(FULL_PROFILE);
    const bound = KEYMAP.flatMap(g => g.rows).filter(r => r.binds);
    expect(bound.length).toBeGreaterThan(8);
    for (const r of bound)
      for (const b of r.binds!)
        for (const key of b.keys) {
          const e = {
            key,
            ctrlKey: b.mods === 'mod',
            metaKey: false,
            shiftKey: b.shift === true,
            altKey: b.mods === 'alt',
          };
          expect(
            commandFor(e, tools),
            `${typeof r.label === 'string' ? r.label : r.label(FULL_PROFILE)}: ${key}`,
          ).not.toBeNull();
        }
  });

  test('opened at the shortcuts, the window lists them', () => {
    const w = open(FULL_PROFILE, 'keys');
    expect(w.getByText('Raccourcis clavier')).toBeTruthy();
    expect(w.getByText('Échanger la principale et la secondaire')).toBeTruthy();
  });
});

describe('the examples', () => {
  test('drawn with SVG, with no colour of their own', () => {
    const { container } = render(
      <>
        <PointKinds />
        <MixExample />
        <Combines />
        <EraserExample />
        <RangeExample />
        <TrajectoryExample />
        <EasesExample />
        <SpinExample />
      </>,
    );
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(23);
    expect(container.querySelectorAll('figcaption').length).toBeGreaterThanOrEqual(23);
    for (const el of container.querySelectorAll('[fill], [stroke], [style]')) {
      expect(el.getAttribute('fill') ?? '').not.toMatch(/^#|rgb/);
      expect(el.getAttribute('stroke') ?? '').not.toMatch(/^#|rgb/);
      expect(el.getAttribute('style')).toBeNull();
    }
  });
});
