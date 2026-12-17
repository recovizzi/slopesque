// @vitest-environment happy-dom
// The import window's small player (R4-07): under the file's name and above « Nom », it plays the file chosen (or the
// sound kept, to compress it again) through an <audio> at Slopesque's master volume, goes where its track is moved,
// and stops — its file let go — when the window closes or the import starts; inactive until the file is read, absent
// when it is refused.
import { changeSound } from '@slopesque/book';
import { masterGain } from '@slopesque/shared';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { useSound } from '../../../sound/store';
import { SoundRefused } from '../../sound';
import { askImport } from './import';
import { editPlan } from './model';
import { fakeCodec, given, openBook, renderSounds, sessions, SOUND_IDS } from './test-support';

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

const wav = (name: string) => new File([new Uint8Array(1000)], name, { type: 'audio/wav' });
const win = () => screen.getByRole('dialog');
const audio = () => win().querySelector('audio')!;

describe('the import window’s player', () => {
  it('sits under the file’s name, above « Nom », and plays the file at the master volume', async () => {
    const o = await openBook(fakeKit().kit);
    renderSounds(o, { codec: fakeCodec({ durationS: 4 }) });
    act(() => askImport(o.live, { kind: 'new', file: wav('porte.wav') }));
    const name = await within(win()).findByRole('textbox', { name: 'Nom' });
    const player = within(win()).getByRole('group', { name: 'Lecteur : porte.wav' });
    const file = within(win()).getByText(/^porte\.wav · /);
    expect(file.compareDocumentPosition(player) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(player.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(audio().src).toMatch(/^blob:/);
    expect(audio().volume).toBeCloseTo(masterGain(useSound.getState().settings));
    expect(within(player).getByText('0:00 / 0:04')).toBeTruthy();

    await userEvent.click(within(player).getByRole('button', { name: 'Écouter porte.wav' }));
    await waitFor(() => expect(audio().paused).toBe(false));
    expect(within(player).getByRole('button', { name: 'Mettre en pause porte.wav' })).toBeTruthy();
    fireEvent.change(within(player).getByRole('slider'), { target: { value: '2.5' } });
    expect(audio().currentTime).toBe(2.5);
    await userEvent.click(within(player).getByRole('button', { name: 'Mettre en pause porte.wav' }));
    expect(audio().paused).toBe(true);
  });

  it('stops and lets the file go when the window closes', async () => {
    const o = await openBook(fakeKit().kit);
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    renderSounds(o, { codec: fakeCodec() });
    act(() => askImport(o.live, { kind: 'new', file: wav('vent.wav') }));
    await within(win()).findByRole('textbox', { name: 'Nom' });
    const el = audio();
    const url = el.src;
    await userEvent.click(within(win()).getByRole('button', { name: 'Écouter vent.wav' }));
    await waitFor(() => expect(el.paused).toBe(false));
    await userEvent.click(within(win()).getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(el.paused).toBe(true);
    expect(revoke).toHaveBeenCalledWith(url);
  });

  it('« Qualité… »: plays the sound the book keeps', async () => {
    const o = await openBook(fakeKit().kit);
    const assetId = await o.assets.put(new Blob([new Uint8Array(64)], { type: 'audio/mpeg' }));
    const s = given(o.live, 'effect', 'Toc', SOUND_IDS[0]);
    editPlan(o.live, p => changeSound(p, s.id, { assetId: assetId! }));
    renderSounds(o, { codec: fakeCodec() });
    act(() => askImport(o.live, { kind: 'quality', soundId: s.id }));
    const player = await within(win()).findByRole('group', { name: 'Lecteur : Toc' });
    expect(audio().src).toMatch(/^blob:/);
    expect(within(player).getByRole('button', { name: 'Écouter Toc' })).toBeTruthy();
  });

  it('inactive until the file is read; absent when it is refused', async () => {
    const o = await openBook(fakeKit().kit);
    let read: (() => void) | null = null;
    const codec = fakeCodec();
    const decode = codec.decode;
    codec.decode = blob => new Promise(r => (read = () => r(decode(blob))));
    renderSounds(o, { codec });
    act(() => askImport(o.live, { kind: 'new', file: wav('pluie.wav') }));
    expect(within(win()).getByRole('button', { name: 'Écouter pluie.wav' })).toHaveProperty('disabled', true);
    await waitFor(() => expect(read).not.toBeNull());
    act(() => read?.());
    await within(win()).findByRole('textbox', { name: 'Nom' });
    expect(within(win()).getByRole('button', { name: 'Écouter pluie.wav' })).toHaveProperty('disabled', false);
    cleanup();

    renderSounds(o, { codec: fakeCodec({ refuse: new SoundRefused('Ce fichier ne se lit pas.') }) });
    act(() => askImport(o.live, { kind: 'new', file: wav('bruit.wav') }));
    await within(win()).findByText('Ce fichier ne se lit pas.');
    expect(within(win()).queryByRole('group', { name: 'Lecteur : bruit.wav' })).toBeNull();
  });

  it('stops when the import starts', async () => {
    const o = await openBook(fakeKit().kit);
    renderSounds(o, { codec: fakeCodec({ encode: () => new Promise(() => undefined) }) });
    act(() => askImport(o.live, { kind: 'new', file: wav('cloche.wav') }));
    await within(win()).findByRole('textbox', { name: 'Nom' });
    await userEvent.click(within(win()).getByRole('button', { name: 'Écouter cloche.wav' }));
    await waitFor(() => expect(audio().paused).toBe(false));
    await userEvent.click(within(win()).getByRole('button', { name: 'Importer' }));
    expect(audio().paused).toBe(true);
    expect(within(win()).getByRole('button', { name: 'Écouter cloche.wav' })).toHaveProperty('disabled', true);
  });
});
