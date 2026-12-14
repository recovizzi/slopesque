// @vitest-environment happy-dom
// Writing and editing a proposition (openspec: add-proposals-app): « Nouvelle proposition » opens the Texte riche's
// editor in the app's place with its title required (« Publier » greyed with why), publishing sends the document and
// clears the draft; « Modifier » (the apps' request) notes the opening, shows the banner, sets the draft being written
// aside and gives it back after « Annuler » or « Enregistrer ».
import type { MemberView, ProposalCardView } from '@slopesque/shared';
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { account, roomState } from '../../testing/room';

const calls: [string, unknown][] = [];
const NOW = Date.now();
const mine: ProposalCardView = {
  id: 5,
  author: 'lea',
  at: NOW - 4 * 60_000,
  editedAt: null,
  title: 'Des tapis',
  cardBlocks: [],
  thumbnail: null,
  pictures: {},
  mentions: [],
  rating: { count: 0, mine: null, othersAverage: null, othersCount: null },
};
const paragraph = (text: string) => ({
  type: 'paragraph' as const,
  attrs: { align: null },
  content: [{ type: 'text' as const, text, marks: [] }],
});
vi.mock('../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    const value: Record<string, unknown> = {
      'proposal:list': { items: [mine], more: false, total: 1 },
      'proposal:get': { ...mine, doc: { v: 1, title: 'Des tapis', content: [paragraph('Le feutre vert')] } },
      'proposal:start-edit': { until: Date.now() + 15 * 60_000 },
      'proposal:post': { id: 6 },
    };
    return Promise.resolve({ ok: true, value: value[name] ?? null });
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));

const { useStore } = await import('../../app/store');
const { resetApps, useApps } = await import('../apps/testing');
const { openApp } = await import('../apps/open');
const { ProposalsApp } = await import('./ProposalsApp');
const { DRAFT, EDIT_DRAFT, EDITING } = await import('./memory');
const { useProposals } = await import('./store');

beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  resetApps('http://s|me');
  useApps.getState().launch('proposals');
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
      members: [{ id: 'lea', name: 'Léa', hue: 330 }] as MemberView[],
    }),
    conn: 'ok',
  });
});
afterEach(() => {
  useApps.getState().askClose('proposals');
  useApps.getState().accept();
  useProposals.getState().reset();
  useStore.setState({ room: null, account: null, conn: 'idle', toasts: [] });
});

const title = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Titre (obligatoire)' });

/** The title given in one paste: typed key by key, each re-renders the editor, which is what made the first cases
 *  slow under a loaded machine; what is asserted is the title, not the keystrokes. */
const enterTitle = async (text: string) => {
  await userEvent.click(title());
  await userEvent.paste(text);
};

/** A draft with a text and no title yet. */
const untitled = () => DRAFT.set({ doc: { v: 1, title: '', content: [paragraph('Un strike chacun')] }, pictures: {} });

test('a new proposition: the title is required, « Publier » is greyed with its reason until there is one', async () => {
  untitled();
  render(<ProposalsApp />);
  await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle proposition' }));
  expect(screen.getByRole('button', { name: /Propositions/ })).toBeTruthy(); // « ‹ Propositions »
  expect(screen.getByText('Nouvelle proposition', { selector: '.proposal-top-title' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Police' })).toBeNull(); // the Texte riche's only
  const publish = screen.getByRole('button', { name: 'Publier' });
  expect(publish.getAttribute('aria-disabled')).toBe('true');
  expect(publish.getAttribute('data-tip')).toBe('Donne un titre à ta proposition.');
  await userEvent.click(publish);
  expect(calls.some(c => c[0] === 'proposal:post')).toBe(false);
  await enterTitle('Une sortie au bowling');
  expect(screen.getByRole('button', { name: 'Publier' }).getAttribute('aria-disabled')).toBeNull();
});

test('publishing sends the document, says it, clears the draft and goes back to the list', async () => {
  untitled();
  render(<ProposalsApp />);
  await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle proposition' }));
  await enterTitle('Une sortie au bowling');
  await userEvent.click(screen.getByRole('button', { name: 'Publier' }));
  await waitFor(() => expect(calls.at(-1)?.[0]).toBe('proposal:post'));
  expect(calls.at(-1)?.[1]).toMatchObject({ doc: { title: 'Une sortie au bowling' } });
  await screen.findByText('Une idée à proposer ?'); // the list again
  expect(useStore.getState().toasts.map(t => t.message)).toContain(
    'Proposition publiée. Modifiable ou supprimable pendant 15 minutes.',
  );
  expect(DRAFT.get().doc.title).toBe('');
});

test('« Modifier »: the opening noted, the banner, the draft aside; « Annuler » brings the draft back', async () => {
  DRAFT.set({ doc: { v: 1, title: 'Mon brouillon', content: [paragraph('à finir')] }, pictures: {} });
  render(<ProposalsApp />);
  await screen.findByText('Des tapis');
  await userEvent.click(screen.getByRole('button', { name: 'Modifier' }));
  await waitFor(() => expect(title().value).toBe('Des tapis'));
  expect(calls.filter(c => c[0] === 'proposal:start-edit')).toEqual([['proposal:start-edit', { id: 5 }]]);
  expect(document.querySelector('.rt-banner strong')!.textContent).toBe('Modifier ta proposition');
  expect(screen.getByText(/modifiable encore 1[45] min · tout le monde verra « modifiée »/)).toBeTruthy();
  expect(DRAFT.get().doc.title).toBe('Mon brouillon'); // aside, untouched
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' })); // nothing changed: no question
  await screen.findByText('Une idée à proposer ?');
  expect(EDITING.get()).toBeNull();
  expect(DRAFT.get().doc.title).toBe('Mon brouillon');
});

test('« Enregistrer » sends the edit; the reader’s « Modifier » (a request of the apps’ API) opens it too', async () => {
  render(<ProposalsApp />);
  await screen.findByText('Des tapis');
  act(() => openApp('proposals', { edit: 5 }));
  await waitFor(() => expect(title().value).toBe('Des tapis'));
  await userEvent.type(title(), ' au choix');
  await userEvent.click(screen.getAllByRole('button', { name: 'Enregistrer' })[0]!);
  await waitFor(() => expect(calls.at(-1)?.[0]).toBe('proposal:edit'));
  expect(calls.at(-1)?.[1]).toMatchObject({ id: 5, doc: { title: 'Des tapis au choix' } });
  await screen.findByText('Une idée à proposer ?');
  expect(useStore.getState().toasts.map(t => t.message)).toContain('Proposition modifiée.');
  expect(EDIT_DRAFT.get().doc.title).toBe('');
});

test('« Annuler » after a change asks first', async () => {
  render(<ProposalsApp />);
  await screen.findByText('Des tapis');
  await userEvent.click(screen.getByRole('button', { name: 'Modifier' }));
  await waitFor(() => expect(title().value).toBe('Des tapis'));
  await userEvent.type(title(), 'x');
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
  expect(screen.getByRole('alertdialog', { name: 'Abandonner les changements ?' })).toBeTruthy();
});
