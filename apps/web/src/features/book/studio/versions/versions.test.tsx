// @vitest-environment happy-dom
// The versions' views over a fake studio (TS-VER-01, TS-VER-03): « Versions ▾ » and its five latest, « Enregistrer une
// version » (a name or the date, Enter, never twice), the window — rows, « Ouvrir en lecture » greyed until the preview
// comes, « Restaurer » and « Supprimer » confirmed, « maintenant » —, the covers' object URLs revoked, a failure said.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../../app/store';
import { StorageError } from '../../storage';
import type { VersionInfo, VersionsApi } from './api';
import { READ_LATER } from './model';
import { SaveVersionDialog } from './SaveVersionDialog';
import { VersionsDialog } from './VersionsDialog';
import { VersionsMenu, type VersionsWindow } from './VersionsMenu';

const iso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

function fakeApi(o: Partial<VersionsApi> = {}) {
  const versions: VersionInfo[] = Array.from({ length: 7 }, (_, i) => ({
    id: `v${i}`,
    name: i === 0 ? 'Avant la page de la mer' : i === 1 ? 'Publié' : `Étape ${i}`,
    origin: i === 1 ? 'publish' : 'manual',
    at: iso(10 + i * 600),
  }));
  const api = {
    versions,
    list: vi.fn(() => Promise.resolve([...versions])),
    cover: vi.fn((id: string) => Promise.resolve(id === 'v0' ? new Blob(['x'], { type: 'image/webp' }) : null)),
    save: vi.fn((name: string) => {
      const v: VersionInfo = { id: `n${versions.length}`, name, origin: 'manual', at: iso(0) };
      versions.unshift(v);
      return Promise.resolve(v);
    }),
    restore: vi.fn(() => Promise.resolve()),
    remove: vi.fn((id: string) => {
      versions.splice(
        versions.findIndex(v => v.id === id),
        1,
      );
      return Promise.resolve();
    }),
    read: null,
    ...o,
  };
  return api;
}

function Host({ api, onRestored = () => {} }: { api: VersionsApi; onRestored?: () => void }) {
  const [win, setWin] = useState<VersionsWindow>(null);
  return <VersionsMenu api={api} title="Pipo" window={win} onWindow={setWin} onRestored={onRestored} />;
}

beforeEach(() => useStore.setState({ toasts: [] }));

describe('« Versions ▾ »', () => {
  it('offers to save one (Ctrl+S), the five latest and all of them', async () => {
    const api = fakeApi();
    render(<Host api={api} />);
    await userEvent.click(screen.getByRole('button', { name: /Versions/ }));
    const menu = await screen.findByRole('menu', { name: 'Versions' });
    const save = within(menu).getByRole('menuitem', { name: /Enregistrer une version…/ });
    expect(save.textContent).toContain('Ctrl+S');
    await waitFor(() => expect(within(menu).getAllByRole('menuitem')).toHaveLength(7));
    expect(within(menu).getByRole('menuitem', { name: /^Avant la page de la mer · \S+/ })).toBeTruthy();
    expect(within(menu).queryByText('Étape 5')).toBeNull();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Toutes les versions…' }));
    expect(await screen.findByRole('dialog', { name: 'Versions de « Pipo »' })).toBeTruthy();
  });

  it('a latest version opens in reading when the preview is there, else the window', async () => {
    const read = vi.fn();
    render(<Host api={fakeApi({ read })} />);
    await userEvent.click(screen.getByRole('button', { name: /Versions/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Publié/ }));
    expect(read).toHaveBeenCalledWith('v1');
  });

  it('saves a version under its name, Enter, and the window closes', async () => {
    const api = fakeApi();
    render(<Host api={api} />);
    await userEvent.click(screen.getByRole('button', { name: /Versions/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Enregistrer une version…/ }));
    const dialog = screen.getByRole('dialog', { name: 'Enregistrer une version' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Nom/ }), 'Avant les couleurs{Enter}');
    expect(api.save).toHaveBeenCalledWith('Avant les couleurs');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Enregistrer une version' })).toBeNull());
  });
});

describe('« Enregistrer une version »', () => {
  it('names a version left without a name by its date, and saves once however fast one clicks', async () => {
    let done: (v: VersionInfo) => void = () => {};
    const save = vi.fn(() => new Promise<VersionInfo>(r => (done = r)));
    const onSaved = vi.fn();
    render(<SaveVersionDialog api={{ save }} onSaved={onSaved} onCancel={() => {}} />);
    const button = screen.getByRole('button', { name: 'Enregistrer' });
    await userEvent.dblClick(button);
    await userEvent.keyboard('{Enter}');
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]).toEqual([expect.stringMatching(/^Version du \d+ \S+, \d\d:\d\d$/)]);
    expect(screen.getByRole('button', { name: 'Enregistrement…' }).hasAttribute('disabled')).toBe(true);
    const v = { id: 'x', name: 'n', origin: 'manual' as const, at: iso(0) };
    await act(async () => done(v));
    expect(onSaved).toHaveBeenCalledWith(v);
  });

  it('says a failure and lets one try again', async () => {
    const save = vi.fn(() => Promise.reject(new StorageError('quota')));
    render(<SaveVersionDialog api={{ save }} onSaved={() => {}} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(useStore.getState().toasts.map(t => t.message)).toContain('Plus de place sur cet appareil.'),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(save).toHaveBeenCalledTimes(2);
  });
});

describe('the window of the versions', () => {
  const open = (api: VersionsApi, onRestored = vi.fn()) => {
    render(<VersionsDialog api={api} title="Pipo" onRestored={onRestored} onClose={() => {}} />);
    return onRestored;
  };

  it('shows each version: its cover, its name, when and where from; reading greyed until the preview', async () => {
    open(fakeApi());
    const row = (await screen.findByText('Publié')).closest('li');
    if (!row) throw new Error('no row');
    expect(row.textContent).toContain('· publiée');
    const read = within(row).getByRole('button', { name: 'Ouvrir en lecture : Publié' });
    expect(read.getAttribute('aria-disabled')).toBe('true');
    expect(read.getAttribute('data-tip')).toBe(READ_LATER);
    expect(screen.getByText(/Restaurer garde d’abord l’état actuel en version/)).toBeTruthy();
  });

  it('restores after a confirmation that says the state now is kept first', async () => {
    const api = fakeApi();
    const onRestored = open(api);
    await userEvent.click(await screen.findByRole('button', { name: 'Restaurer : Publié' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Restaurer cette version ?' });
    expect(confirm.textContent).toContain('Restaurer garde d’abord l’état actuel en version.');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Restaurer' }));
    expect(api.restore).toHaveBeenCalledWith('v1');
    await waitFor(() => expect(onRestored).toHaveBeenCalled());
  });

  it('deletes after a confirmation; cancelled, nothing happens', async () => {
    const api = fakeApi();
    open(api);
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer : Étape 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(api.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer : Étape 2' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Supprimer cette version ?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
    expect(api.remove).toHaveBeenCalledWith('v2');
    await waitFor(() => expect(screen.queryByText('Étape 2')).toBeNull());
  });

  it('saves one now, named by its date, and lists it', async () => {
    const api = fakeApi();
    open(api);
    await screen.findByText('Publié');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer une version maintenant' }));
    expect(api.save).toHaveBeenCalledWith(expect.stringMatching(/^Version du /));
    expect(await screen.findByText(api.versions[0].name)).toBeTruthy();
  });

  it('shows the covers by object URLs, revoked when the window goes', async () => {
    const made = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cover');
    const revoked = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const { unmount } = render(
      <VersionsDialog api={fakeApi()} title="Pipo" onRestored={() => {}} onClose={() => {}} />,
    );
    await waitFor(() => expect(document.querySelector('.mph-version-pic img')?.getAttribute('src')).toBe('blob:cover'));
    expect(made).toHaveBeenCalledTimes(1);
    unmount();
    expect(revoked).toHaveBeenCalledWith('blob:cover');
    made.mockRestore();
    revoked.mockRestore();
  });

  it('says when there is none', async () => {
    open(fakeApi({ list: () => Promise.resolve([]) }));
    expect(await screen.findByText('Pas encore de version de ce livre.')).toBeTruthy();
  });
});
