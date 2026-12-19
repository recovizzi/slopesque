// @vitest-environment happy-dom
// The page turn's noise in the Sons tab (book-app « Le bruit de page du livre »): « Aucun » by default; the
// rustle built into the reader, one of the book's effects (no ambience, unless it is the one chosen), or « Importer un
// son… » — the import window, the effect proposed, the sound chosen once imported, one step —; the list marks the sound
// that turns the pages; a sound longer than 3 s says only its start is heard; ▶ listens to it, the rustle from the
// reader's module; each choice a step of the structure's history (Ctrl+Z, Ctrl+Y); deleting that sound says the rustle
// replaces it, and does it.
import { changeSound, choosePageTurn, PAGE_TURN_NONE, PAGE_TURN_RUSTLE } from '@slopesque/book';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { editPlan } from './model';
import { LONG_TURN } from '../../parts/PageTurn';
import { fakeCodec, given, openBook, renderSounds, sessions, SOUND_IDS } from './test-support';

const heard = vi.hoisted(() => ({ bytes: [] as ArrayBuffer[], rustle: new ArrayBuffer(8) }));
vi.mock('../../sound', async importOriginal => ({
  ...(await importOriginal<typeof import('../../sound')>()),
  listenTo: (bytes: ArrayBuffer) => {
    heard.bytes.push(bytes);
    return Promise.resolve({
      snapshot: () => ({ started: true, paused: false, audible: true }),
      play: () => undefined,
      pause: () => undefined,
      stop: () => undefined,
      onChange: () => () => undefined,
      done: new Promise<void>(() => undefined),
    });
  },
}));
vi.mock('../../preview/reader', async importOriginal => ({
  ...(await importOriginal<typeof import('../../preview/reader')>()),
  loadReader: () => Promise.resolve({ rustleBytes: () => Promise.resolve(heard.rustle) }),
}));

afterEach(async () => {
  cleanup();
  heard.bytes.length = 0;
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

async function ready() {
  const o = await openBook(fakeKit().kit);
  const forest = given(o.live, 'ambiance', 'Forêt', SOUND_IDS[0]);
  const page = given(o.live, 'effect', 'Page', SOUND_IDS[1]);
  const storm = given(o.live, 'effect', 'Orage', SOUND_IDS[2]);
  editPlan(o.live, p => changeSound(p, storm.id, { durationS: 12 }));
  return { ...o, forest, page, storm, plan: () => o.live.s.getState().book.sound };
}

const choice = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Bruit de page' });
const labels = () =>
  within(choice())
    .getAllByRole<HTMLOptionElement>('option')
    .map(x => x.textContent);
const listen = () => screen.getByRole('button', { name: 'Écouter le bruit de page' });
const toHistory = () => screen.getByRole('button', { name: 'Tout voir' }).focus();

describe('the page turn’s noise', () => {
  it('« Aucun » by default; the rustle, the book’s effects, the import offered; no ambience', async () => {
    const o = await ready();
    renderSounds(o);
    expect(choice().value).toBe(PAGE_TURN_NONE);
    expect(labels()).toEqual(['Aucun', 'Froissement (intégré)', 'Page', 'Orage', 'Importer un son…']);
    expect(listen()).toHaveProperty('disabled', true);
    await userEvent.selectOptions(choice(), PAGE_TURN_RUSTLE);
    expect(o.plan()).toMatchObject({ pageTurnSound: true, pageTurnSoundId: null });
    expect(listen()).toHaveProperty('disabled', false);
    await userEvent.selectOptions(choice(), PAGE_TURN_NONE);
    expect(o.plan()).toMatchObject({ pageTurnSound: false, pageTurnSoundId: null });
  });

  it('a sound chosen: marked in the list; past 3 s, only its start heard; one step, undone and redone', async () => {
    const o = await ready();
    renderSounds(o);
    await userEvent.selectOptions(choice(), o.page.id);
    expect(o.plan()).toMatchObject({ pageTurnSound: true, pageTurnSoundId: o.page.id });
    const row = (name: string) => screen.getByRole('button', { name: `Actions : ${name}` }).closest('li')!;
    expect(within(row('Page')).getByText('Bruit de page')).toBeTruthy();
    expect(within(row('Orage')).queryByText('Bruit de page')).toBeNull();
    expect(screen.queryByText(LONG_TURN)).toBeNull();
    await userEvent.selectOptions(choice(), o.storm.id);
    expect(screen.getByText(LONG_TURN)).toBeTruthy();
    toHistory();
    await userEvent.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(choice().value).toBe(o.page.id));
    await userEvent.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(choice().value).toBe(PAGE_TURN_NONE));
    await userEvent.keyboard('{Control>}y{/Control}');
    await waitFor(() => expect(choice().value).toBe(o.page.id));
  });

  it('an ambience chosen stays offered', async () => {
    const o = await ready();
    act(() => void editPlan(o.live, p => choosePageTurn(p, o.forest.id)));
    renderSounds(o);
    expect(choice().value).toBe(o.forest.id);
    expect(labels()).toEqual(['Aucun', 'Froissement (intégré)', 'Forêt', 'Page', 'Orage', 'Importer un son…']);
  });

  it('▶ listens to the rustle, from the reader’s module', async () => {
    const o = await ready();
    act(() => void editPlan(o.live, p => choosePageTurn(p, PAGE_TURN_RUSTLE)));
    renderSounds(o);
    await userEvent.click(listen());
    await waitFor(() => expect(heard.bytes).toEqual([heard.rustle]));
    expect(await screen.findByRole('button', { name: 'Mettre en pause le bruit de page' })).toBeTruthy();
  });

  it('« Importer un son… »: the effect proposed, the sound chosen once imported, one step', async () => {
    const o = await ready();
    act(() => void editPlan(o.live, p => choosePageTurn(p, o.page.id)));
    renderSounds(o, { codec: fakeCodec({ durationS: 5 }) });
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Son du bruit de page"]')!;
    const click = vi.spyOn(input, 'click');
    await userEvent.selectOptions(choice(), 'import');
    expect(click).toHaveBeenCalled();
    expect(choice().value).toBe(o.page.id);
    await userEvent.upload(input, new File([new Uint8Array(500)], 'porte.wav', { type: 'audio/wav' }));
    const win = await screen.findByRole('dialog', { name: 'Importer un son' });
    await within(win).findByRole('textbox', { name: 'Nom' });
    expect(within(win).getByRole('button', { name: 'Bruitage' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(win).getByText(LONG_TURN)).toBeTruthy();
    await userEvent.click(within(win).getByRole('button', { name: 'Importer' }));
    await waitFor(() => expect(o.plan().sounds).toHaveLength(4));
    const made = o.plan().sounds.find(s => s.name === 'Porte')!;
    expect(made.kind).toBe('effect');
    expect(o.plan()).toMatchObject({ pageTurnSound: true, pageTurnSoundId: made.id });
    toHistory();
    await userEvent.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(o.plan().sounds).toHaveLength(3));
    expect(o.plan()).toMatchObject({ pageTurnSound: true, pageTurnSoundId: o.page.id });
  });

  it('deleting its sound says the rustle replaces it, and gives it', async () => {
    const o = await ready();
    act(() => void editPlan(o.live, p => choosePageTurn(p, o.page.id)));
    renderSounds(o);
    await userEvent.click(screen.getByRole('button', { name: 'Actions : Page' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Supprimer/ }));
    const confirm = screen.getByRole('alertdialog');
    expect(within(confirm).getByText(/Il sert aussi de bruit de page : le froissement le remplacera\./)).toBeTruthy();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
    expect(o.plan()).toMatchObject({ pageTurnSound: true, pageTurnSoundId: null });
    expect(choice().value).toBe(PAGE_TURN_RUSTLE);
  });
});
