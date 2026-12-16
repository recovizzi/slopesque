// @vitest-environment happy-dom
// The document editor mounted by a host (openspec add-proposals-app, design decision 1; richtext-app « Éditeur
// réutilisable par profil », « Action principale grisée avec sa raison »): a profile's words and title rule (a
// required title: its label, its reason in the main action's tooltip, the action greyed and not run), the host's own
// reason first, the preview in the profile's words, the handle (final, reason, clear, flush, isBlank), and the draft
// kept where the host says (read at mount, kept a moment after a change, at once on flush, clear and unmount).
import type { Editor } from '@tiptap/core';
import type { RichDoc } from '@slopesque/shared';
import { userEvent } from '@testing-library/user-event';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createRef, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { account, member, roomState } from '../../../testing/room';

vi.mock('../fonts', async orig => ({
  ...(await orig<typeof import('../fonts')>()),
  useFonts: () => {},
  loadBundledFonts: () => Promise.resolve(),
}));
vi.mock('../../../app/net', () => ({
  request: () => Promise.resolve({ ok: true, value: null }),
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));

const { useStore } = await import('../../../app/store');
const { closeReader, useDocReader } = await import('../reader/store');
const { DocEditor } = await import('./DocEditor');
const { TEXT_PROFILE } = await import('./profile');
const { useRoomForEditor } = await import('../room-source');
type Profile = typeof TEXT_PROFILE;
type Handle = import('./types').DocEditorHandle;
type Draft = import('../model').Draft;

const PROPOSAL: Profile = {
  dialect: 'chat',
  parts: { ...TEXT_PROFILE.parts, fonts: false },
  title: 'required',
  upload: 'poll',
  mentions: { specials: false },
  words: {
    ...TEXT_PROFILE.words,
    action: 'Publier',
    actionEditing: 'Enregistrer la proposition',
    preview: 'Telle que le salon la lira',
    titleMissing: 'Donne un titre à ta proposition.',
  },
};
const doc = (title: string, text = 'Un tapis vert'): RichDoc => ({
  v: 1,
  title,
  content: [{ type: 'paragraph', attrs: { align: null }, content: text ? [{ type: 'text', text, marks: [] }] : [] }],
});

/** A host's draft store, in memory: what it was given. */
function memory(start: Draft) {
  const kept: Draft[] = [];
  let now = start;
  return {
    kept,
    store: {
      get: () => now,
      set: (d: Draft) => {
        now = d;
        kept.push(d);
      },
    },
  };
}
/** The editor as a host mounts it: with the shell's room. */
function Host(props: Omit<ComponentProps<typeof DocEditor>, 'room'>) {
  return <DocEditor {...props} room={useRoomForEditor()} />;
}
function mount(profile: Profile, start: Draft, action: Partial<{ block: string | null; editing: boolean }> = {}) {
  const m = memory(start),
    run = vi.fn(),
    handle = createRef<Handle>();
  const view = render(
    <Host
      profile={profile}
      draft={m.store}
      handle={handle}
      action={{ editing: false, block: null, busy: false, run, ...action }}
    />,
  );
  return { ...m, run, handle, view };
}
const main = (name: string) => screen.getByRole('button', { name });
const title = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });

beforeEach(() => {
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
      members: [
        member({ id: 'lea', name: 'Léa', presence: 'here' }),
        member({ id: 'max', name: 'Max', presence: 'here' }),
      ],
      emoji: [],
      stickers: [],
      activity: { activity: 'chat' },
    }),
    conn: 'ok',
  });
});
afterEach(() => {
  closeReader();
  vi.useRealTimers();
  useStore.setState({ room: null, account: null, conn: 'idle' });
});

describe('a profile', () => {
  test('Texte riche’s: « Titre (facultatif) », « Envoyer dans le chat », empty: greyed with its reason', () => {
    const { run } = mount(TEXT_PROFILE, { doc: doc('', ''), pictures: {} });
    expect(title('Titre (facultatif)').getAttribute('aria-required')).toBeNull();
    const send = main('Envoyer dans le chat');
    expect(send.getAttribute('aria-disabled')).toBe('true');
    expect(send.getAttribute('data-tip')).toBe('Le document est vide.');
    expect((send as HTMLButtonElement).disabled).toBe(false); // still in the keyboard's order
    fireEvent.click(send);
    expect(run).not.toHaveBeenCalled();
  });

  test('a required title: its label, its reason until written, then the action runs', () => {
    const { run, handle } = mount(PROPOSAL, { doc: doc(''), pictures: {} });
    const field = title('Titre (obligatoire)');
    expect(field.getAttribute('aria-required')).toBe('true');
    expect(main('Publier').getAttribute('data-tip')).toBe('Donne un titre à ta proposition.');
    expect(handle.current!.reason()).toBe('Donne un titre à ta proposition.');
    fireEvent.click(main('Publier'));
    expect(run).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '   ' } });
    expect(main('Publier').getAttribute('aria-disabled')).toBe('true');
    fireEvent.change(field, { target: { value: '  Des tapis au choix ' } });
    expect(main('Publier').getAttribute('aria-disabled')).toBeNull();
    expect(handle.current!.reason()).toBeNull();
    fireEvent.click(main('Publier'));
    expect(run).toHaveBeenCalledOnce();
    expect(handle.current!.final().doc.title).toBe('Des tapis au choix');
  });

  test('the host’s reason first; editing: its words; the preview in the profile’s words', () => {
    mount(PROPOSAL, { doc: doc('Idée'), pictures: {} }, { block: 'Ailleurs.', editing: true });
    const save = main('Enregistrer la proposition');
    expect(save.getAttribute('data-tip')).toBe('Ailleurs.');
    expect(screen.queryByRole('button', { name: 'Effacer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Aperçu' }));
    expect(useDocReader.getState().target).toMatchObject({
      kind: 'preview',
      note: 'Telle que le salon la lira',
      action: { label: 'Enregistrer la proposition', reason: 'Ailleurs.' },
      draft: { doc: { title: 'Idée' } },
    });
  });

  test('« Police »: Texte riche’s, a run set in a bundled font kept as the chat’s font mark', async () => {
    const { handle } = mount(TEXT_PROFILE, { doc: doc('', 'Un tapis vert'), pictures: {} });
    const text = screen.getByRole('textbox', { name: 'Texte du document' }) as HTMLElement & { editor?: Editor };
    act(() => void text.editor!.commands.selectAll());
    await userEvent.click(screen.getByRole('button', { name: 'Police' }));
    expect(screen.getAllByRole('menuitemradio')[0]!.textContent).toBe('Par défaut');
    expect(screen.queryByText('Polices du livre')).toBeNull();
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Fredoka' }));
    expect(handle.current!.final().doc.content[0]).toMatchObject({
      content: [{ text: 'Un tapis vert', marks: [{ type: 'font', attrs: { key: 'fredoka' } }] }],
    });
    const run = text.querySelector<HTMLElement>('span.rt-font')!;
    expect(run.getAttribute('data-font')).toBe('fredoka');
    expect(run.style.fontFamily).toContain('Fredoka');
  });

  test('« Police » not offered by a profile without it', () => {
    mount(PROPOSAL, { doc: doc('Idée'), pictures: {} });
    expect(screen.queryByRole('button', { name: 'Police' })).toBeNull();
  });

  test('the special mentions offered by the profile only', () => {
    const codes = (specials: boolean) =>
      renderHook(() => useRoomForEditor())
        .result.current.mentions('', specials)
        .map(s => s.code);
    expect(codes(true)).toEqual(['everyone', 'activity', 'Max']);
    expect(codes(false)).toEqual(['Max']);
  });
});

describe('the handle and the draft store', () => {
  test('read at mount; a change kept a moment later, at once on flush', () => {
    vi.useFakeTimers();
    const { kept, handle } = mount(TEXT_PROFILE, { doc: doc('Compte rendu'), pictures: {} });
    expect(title('Titre (facultatif)').value).toBe('Compte rendu');
    expect(handle.current!.isBlank()).toBe(false);
    fireEvent.change(title('Titre (facultatif)'), { target: { value: 'Compte rendu, corrigé ' } });
    expect(kept).toHaveLength(0);
    act(() => vi.advanceTimersByTime(400));
    expect(kept.at(-1)!.doc.title).toBe('Compte rendu, corrigé '); // kept as typed
    fireEvent.change(title('Titre (facultatif)'), { target: { value: 'Bilan' } });
    act(() => handle.current!.flush());
    expect(kept.at(-1)!.doc.title).toBe('Bilan');
  });

  test('clear: everything empty, kept at once; the editor gone: what is pending kept', () => {
    const { kept, handle, view } = mount(TEXT_PROFILE, { doc: doc('Compte rendu'), pictures: {} });
    act(() => handle.current!.clear());
    expect(handle.current!.isBlank()).toBe(true);
    expect(kept.at(-1)).toMatchObject({ doc: { title: '' }, pictures: {} });
    expect(title('Titre (facultatif)').value).toBe('');
    fireEvent.change(title('Titre (facultatif)'), { target: { value: 'Nouveau' } });
    view.unmount();
    expect(kept.at(-1)!.doc.title).toBe('Nouveau');
  });
});

describe('the tone of its interface (a host’s `glass`, the device’s)', () => {
  const draft = () => memory({ doc: doc('Règles'), pictures: {} }).store;
  const action = { editing: false, block: null, busy: false, run: () => {} };
  const bar = () => screen.getByRole('toolbar', { name: 'Mise en forme' });

  test('given: the bar on the glass, the root in the tone, the theme button at the bar’s end asking for the other', () => {
    const asked = vi.fn();
    const { container } = render(
      <Host profile={TEXT_PROFILE} draft={draft()} action={action} glass="frost" onGlassChange={asked} />,
    );
    expect(container.querySelector<HTMLElement>('.rt-app')!.dataset.glass).toBe('frost');
    expect(bar().classList).toContain('glass');
    const theme = screen.getByRole('button', { name: 'Interface givrée — passer à la sombre' });
    expect(bar().contains(theme)).toBe(true);
    fireEvent.click(theme);
    expect(asked).toHaveBeenLastCalledWith('dark');
  });

  test('a menu of the bar opens in the same tone', async () => {
    render(<Host profile={TEXT_PROFILE} draft={draft()} action={action} glass="frost" onGlassChange={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /^Insérer/ }));
    expect(screen.getByRole('menu').closest('[data-glass]')?.getAttribute('data-glass')).toBe('frost');
  });

  test('none: the plain bar, no theme button', () => {
    const { container } = render(<Host profile={TEXT_PROFILE} draft={draft()} action={action} />);
    expect(container.querySelector<HTMLElement>('.rt-app')!.dataset.glass).toBeUndefined();
    expect(bar().classList).not.toContain('glass');
    expect(screen.queryByRole('button', { name: /^Interface/ })).toBeNull();
  });
});
