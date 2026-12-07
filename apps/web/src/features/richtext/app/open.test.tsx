// @vitest-environment happy-dom
// Editing a document sent (openspec: add-richtext-app, « Modifier un document envoyé »; add-draw-app, « API des
// applications »): « Modifier » asks the server, then opens the app with the edit as its request; the app takes it as
// it mounts — the draft being written set aside, the document in its place, its banner —, and the edit over brings
// the draft back. Opened again on the same document: what was changed stays.
import type { MessageView, RichDoc } from '@slopesque/shared';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { account, roomState } from '../../../testing/room';

const sent: [string, unknown][] = [];
vi.mock('../../../app/net', () => ({
  request: (name: string, body: unknown) => {
    sent.push([name, body]);
    return Promise.resolve({ ok: true, value: { until: Date.now() + 15 * 60_000 } });
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));

const { useStore } = await import('../../../app/store');
const { useApps } = await import('../../apps/store');
const { NO_APPS } = await import('../../apps/model');
const { asideMemory, draftMemory, editingMemory, endDocEdit, openDocEdit } = await import('./open');
const { RichTextApp } = await import('./RichTextApp');

const doc = (t: string): RichDoc => ({
  v: 1,
  title: t,
  content: [{ type: 'paragraph', attrs: { align: null }, content: [] }],
});
const message = (id: number, title: string) =>
  ({ id, at: 1000, kind: 'doc', data: { doc: doc(title), pictures: {} } }) as Partial<MessageView> as MessageView;

beforeEach(() => {
  localStorage.clear();
  sent.length = 0;
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({ room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 }, members: [] }),
    conn: 'ok',
  });
});
afterEach(() => {
  cleanup();
  useApps.getState().askClose('text');
  useApps.getState().accept();
  useStore.setState({ room: null, account: null, conn: 'idle' });
});

test('« Modifier »: the app opened takes the edit at its mount, the draft set aside, then back', async () => {
  draftMemory().set({ doc: doc('Mon brouillon'), pictures: {} });
  await openDocEdit(message(7, 'Compte rendu'));
  expect(sent).toEqual([['doc:edit-open', { id: 7 }]]);
  expect(useApps.getState().active).toBe('text');
  expect(editingMemory().get()).toBeNull(); // waiting for the app
  render(<RichTextApp />);
  expect(editingMemory().get()).toMatchObject({ room: 'ABCD-EFGH', id: 7, at: 1000, original: doc('Compte rendu') });
  expect(asideMemory().get()?.doc.title).toBe('Mon brouillon');
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Titre (facultatif)' }).value).toBe('Compte rendu');
  expect(screen.getByText('Modifier le document envoyé')).toBeTruthy();
  act(() => endDocEdit());
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Titre (facultatif)' }).value).toBe('Mon brouillon');
});

test('the app open takes it at once; the same document again: what was changed stays', async () => {
  render(<RichTextApp />);
  await act(() => openDocEdit(message(7, 'Compte rendu')));
  expect(editingMemory().get()?.id).toBe(7);
  draftMemory().set({ doc: doc('Compte rendu, corrigé'), pictures: {} });
  await act(() => openDocEdit(message(7, 'Compte rendu')));
  expect(draftMemory().get().doc.title).toBe('Compte rendu, corrigé');
  expect(asideMemory().get()?.doc.title).toBe(''); // the empty draft set aside once, kept
});
