// @vitest-environment happy-dom
// The list of the book's sounds and the import window (openspec add-book-app, book-app « Sons d'un livre », « Poser les
// sons sur les pages »; F-170, F-171, F-175, TS-SON-01 to 04): a file chosen → the window, its kind guessed by its
// length, its quality, its size estimated, compressed with a Meter, kept as an MP3 of the book, in the list with its
// facts and the total; a file refused with its sentence, nothing added; « Annuler » during the compression, nothing
// added; « ⋯ »: Renommer, Volume relatif, Supprimer (the confirmation counts its pages), Remplacer, Qualité; ▶ where
// the panel can't play.
import { putMark } from '@slopesque/book';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { SoundRefused } from '../../sound';
import { UNREADABLE } from '../../sound/encode';
import { askImport } from './import';
import { editPlan } from './model';
import { fakeCodec, given, openBook, renderSounds, sessions, SOUND_IDS } from './test-support';

afterEach(async () => {
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

const fileField = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;
const wav = (name: string) => new File([new Uint8Array(540_000)], name, { type: 'audio/wav' });
const win = () => screen.getByRole('dialog');

describe('importing a sound', () => {
  it('a short file: an effect, normal quality, its size; compressed and in the list as an MP3', async () => {
    const o = await openBook(fakeKit().kit);
    const say = vi.fn();
    renderSounds(o, { codec: fakeCodec({ durationS: 3 }), say });
    await userEvent.upload(fileField(), wav('mouette-du-port.wav'));
    expect(await within(win()).findByText('mouette-du-port.wav · 0:03 · 527 Ko')).toBeTruthy();
    expect(within(win()).getByRole('textbox', { name: 'Nom' })).toHaveProperty('value', 'Mouette du port');
    expect(within(win()).getByRole('button', { name: 'Bruitage' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(win()).getByText(/environ 35 Ko une fois compressé/)).toBeTruthy();
    await userEvent.click(within(win()).getByRole('button', { name: 'Légère · 64 kb/s mono' }));
    expect(within(win()).getByText(/environ 23 Ko/)).toBeTruthy();
    await userEvent.click(within(win()).getByRole('button', { name: 'Importer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [s] = o.live.s.getState().book.sound.sounds;
    expect(s).toMatchObject({ name: 'Mouette du port', kind: 'effect', quality: 'light', bytes: 4, durationS: 3 });
    expect((await o.store.asset(o.b.book.id, s.assetId))?.type).toBe('audio/mpeg');
    expect(say).toHaveBeenCalledWith('« Mouette du port » est dans le livre.');
    expect(screen.getByText('0:03 · 1 Ko · légère')).toBeTruthy();
    expect(screen.getByText('1 son · 1 Ko')).toBeTruthy();
  });

  it('a long file is offered as an ambience, with the advice past 5 minutes', async () => {
    const o = await openBook(fakeKit().kit);
    renderSounds(o, { codec: fakeCodec({ durationS: 6 * 60 }) });
    act(() => askImport(o.live, { kind: 'new', file: wav('foret.wav') }));
    await within(win()).findByText(/elle boucle/);
    expect(within(win()).getByRole('button', { name: 'Ambiance' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('a file the browser can’t read: refused with its reason, nothing added', async () => {
    const o = await openBook(fakeKit().kit);
    renderSounds(o, { codec: fakeCodec({ refuse: new SoundRefused(UNREADABLE) }) });
    act(() => askImport(o.live, { kind: 'new', file: wav('faux.mp3') }));
    expect(await within(win()).findByText(UNREADABLE)).toBeTruthy();
    expect(within(win()).queryByRole('button', { name: 'Importer' })).toBeNull();
    await userEvent.click(within(win()).getByRole('button', { name: 'Fermer' }));
    expect(o.live.s.getState().book.sound.sounds).toEqual([]);
  });

  it('« Annuler » during the compression stops it: nothing kept', async () => {
    const o = await openBook(fakeKit().kit);
    const aborted = vi.fn();
    const encode = (_: unknown, __: unknown, e: { signal?: AbortSignal; onProgress?: (d: number) => void }) =>
      new Promise<Uint8Array>((_r, reject) => {
        e.onProgress?.(0.64);
        e.signal?.addEventListener('abort', () => {
          aborted();
          reject(e.signal?.reason);
        });
      });
    renderSounds(o, { codec: fakeCodec({ encode }) });
    act(() => askImport(o.live, { kind: 'new', file: wav('pluie.wav') }));
    await userEvent.click(await within(win()).findByRole('button', { name: 'Importer' }));
    expect(await within(win()).findByText(/Compression… 64 %/)).toBeTruthy();
    expect(within(win()).getByRole('meter', { name: 'Compression' })).toBeTruthy();
    await userEvent.click(within(win()).getByRole('button', { name: 'Annuler' }));
    expect(aborted).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(o.live.s.getState().book.sound.sounds).toEqual([]);
  });
});

describe('a sound’s « ⋯ »', () => {
  const menu = async (name: string, item: string) => {
    await userEvent.click(screen.getByRole('button', { name: `Actions : ${name}` }));
    await userEvent.click(screen.getByRole('menuitem', { name: item }));
  };

  it('renamed; its relative volume; deleted after a confirmation that counts its pages, off them', async () => {
    const o = await openBook(fakeKit().kit);
    const s = given(o.live, 'ambiance', 'Forêt', SOUND_IDS[0]);
    editPlan(o.live, p => putMark(putMark(p, o.b.pages[1].id, s.id), o.b.pages[3].id, s.id));
    const say = vi.fn();
    renderSounds(o, { say });
    await menu('Forêt', 'Renommer…');
    const name = within(win()).getByRole('textbox', { name: 'Nom' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Bois{Enter}');
    expect(o.live.s.getState().book.sound.sounds[0].name).toBe('Bois');
    await menu('Bois', 'Volume relatif…');
    fireEvent.change(within(win()).getByRole('slider', { name: 'Volume relatif' }), { target: { value: '90' } });
    expect(o.live.s.getState().book.sound.sounds[0].volume).toBe(0.9);
    await userEvent.click(within(win()).getByRole('button', { name: 'Fermer' }));
    await menu('Bois', 'Supprimer…');
    expect(
      within(screen.getByRole('alertdialog')).getByText('Il est posé sur 2 pages : il en sera retiré.'),
    ).toBeTruthy();
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }));
    expect(o.live.s.getState().book.sound).toMatchObject({ sounds: [], cues: [] });
    expect(say).toHaveBeenCalledWith('« Bois » est supprimé.');
  });

  it('« Remplacer… » takes a file for the same sound, its pages keeping it', async () => {
    const o = await openBook(fakeKit().kit);
    const s = given(o.live, 'effect', 'Mouette', SOUND_IDS[1]);
    editPlan(o.live, p => putMark(p, o.b.pages[2].id, s.id));
    renderSounds(o, { codec: fakeCodec({ durationS: 2 }) });
    await menu('Mouette', 'Remplacer…');
    await userEvent.upload(fileField(), wav('goeland.wav'));
    expect(await within(win()).findByText(/Ses pages le gardent ; il reste bruitage/)).toBeTruthy();
    await userEvent.click(within(win()).getByRole('button', { name: 'Remplacer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const plan = o.live.s.getState().book.sound;
    expect(plan.sounds).toEqual([expect.objectContaining({ id: s.id, name: 'Mouette', durationS: 2, bytes: 4 })]);
    expect(plan.sounds[0].assetId).not.toBe(s.assetId);
    expect(plan.cues).toHaveLength(1);
  });

  it('« Qualité… » compresses the sound kept again, the other quality offered', async () => {
    const o = await openBook(fakeKit().kit);
    const id = await o.assets.put(new Blob([Uint8Array.of(1, 2)], { type: 'audio/mpeg' }));
    const s = given(o.live, 'ambiance', 'Vagues', SOUND_IDS[2]);
    editPlan(o.live, p => ({ ...p, sounds: [{ ...s, assetId: id!, quality: 'light' }] }));
    renderSounds(o, { codec: fakeCodec({ durationS: 125 }) });
    await menu('Vagues', 'Qualité…');
    expect(await within(win()).findByText(/ce que la qualité légère a perdu ne revient pas/)).toBeTruthy();
    expect(within(win()).getByRole('button', { name: 'Normale · 96 kb/s' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(within(win()).getByRole('button', { name: 'Compresser' }));
    await waitFor(() => expect(o.live.s.getState().book.sound.sounds[0].quality).toBe('normal'));
  });

  it('▶ where the panel has no Web Audio: said', async () => {
    const o = await openBook(fakeKit().kit);
    const id = await o.assets.put(new Blob([Uint8Array.of(1, 2)], { type: 'audio/mpeg' }));
    const s = given(o.live, 'effect', 'Mouette', SOUND_IDS[0]);
    editPlan(o.live, p => ({ ...p, sounds: [{ ...s, assetId: id! }] }));
    const say = vi.fn();
    renderSounds(o, { say });
    await userEvent.click(screen.getByRole('button', { name: 'Écouter Mouette' }));
    await waitFor(() => expect(say).toHaveBeenCalledWith('Ce navigateur ne joue pas de son ici.'));
  });

  it('past 15 Mo of sounds: a warning', async () => {
    const o = await openBook(fakeKit().kit);
    const s = given(o.live, 'ambiance', 'Longue', SOUND_IDS[0]);
    editPlan(o.live, p => ({ ...p, sounds: [{ ...s, bytes: 16 * 1024 * 1024 }] }));
    renderSounds(o);
    expect(screen.getByText(/Plus de 15 Mo de sons/)).toBeTruthy();
  });
});
