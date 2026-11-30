// @vitest-environment happy-dom
// The chat's commands in its field (openspec: chat-activity, Commandes du chat): « / » lists them; after « /activity »,
// « menu » comes first and, taken (Entrée or a click), opens the window of the activities at once, the field emptied,
// nothing sent; a command written out leaves with Entrée although a suggestion shows; an unknown one is said to me.
import type { AccountView, CardsView, MemberView, RoomState } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const sent: { ev: string; body: unknown }[] = [];
vi.mock('../../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve({ ok: true, value: 'vote' });
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));
vi.mock('../../../lib/emoji', async orig => ({
  ...(await orig<typeof import('../../../lib/emoji')>()),
  loadCodes: () => Promise.resolve(),
}));

const { useStore } = await import('../../../app/store');
const { Composer } = await import('./Composer');
const { useAttachments } = await import('./useAttachments');

const onModal = vi.fn();
beforeEach(() => {
  sent.length = 0;
  onModal.mockReset();
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat' | 'activity' | 'cards' | 'hostId'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [{ id: 'lea', name: 'Léa', hue: 200 } as MemberView, { id: 'hugo', name: 'Hugo', hue: 30 } as MemberView],
    hostId: 'hugo',
    emoji: [],
    scope: '',
    chat: { messages: [], hasMore: false, start: 'begin', since: null },
    activity: { activity: 'chat' },
    cards: { seats: [] as CardsView['seats'] } as CardsView,
  };
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: room as RoomState,
    conn: 'ok',
    note: '',
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear(); // the draft kept on the device
  useStore.setState({ room: null, account: null });
});

function Field() {
  const ref = useRef<HTMLInputElement>(null),
    files = useAttachments(ref, []);
  return (
    <Composer
      inputRef={ref}
      files={files}
      replyTo={null}
      setReplyTo={() => {}}
      edit={null}
      setEdit={() => {}}
      custom={[]}
      onModal={onModal}
    />
  );
}
const field = () => screen.getByPlaceholderText<HTMLInputElement>(/Écrire un message/);
const options = () => screen.queryAllByRole('option').map(o => o.textContent);

test('« / » lists the commands with what they do', async () => {
  render(<Field />);
  await userEvent.setup().type(field(), '/');
  const codes = screen.getAllByRole('option').map(o => o.querySelector('.sg-code')?.textContent);
  expect(codes).toEqual(['/activity', '/hote', '/credit-social', '/kick', '/effet']);
});

test('« /activity » then a space: « menu » first; Entrée opens the window at once, the field emptied, nothing sent', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/activity ');
  expect(options()[0]).toBe('menuouvrir le menu des activités');
  expect(options().slice(1, 3)).toEqual(['chatChat', 'demi-disqueDemi-disque : Rayon libre, Amphithéâtre']);
  await user.keyboard('{Enter}');
  expect(onModal).toHaveBeenCalledWith({ kind: 'activity', at: null });
  expect(field().value).toBe('');
  expect(sent).toEqual([]);
  expect(options()).toEqual([]);
});

test('« menu » clicked (by a player who is not the host): the same window, its alias kept', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/activité m');
  expect(options()).toEqual(['menuouvrir le menu des activités']);
  fireEvent.mouseDown(screen.getByRole('option'));
  await vi.waitFor(() => expect(onModal).toHaveBeenCalledWith({ kind: 'activity', at: null }));
  expect(field().value).toBe('');
  expect(sent).toEqual([]);
});

test('a choice written out leaves with Entrée, a suggestion showing; Tab takes the suggestion', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/activity car');
  await user.keyboard('{Tab}');
  expect(field().value).toBe('/activity cartes ');
  await user.clear(field());
  await user.type(field(), '/activity sondage');
  expect(options()).toEqual(['sondageSondage']);
  await user.keyboard('{Enter}');
  await vi.waitFor(() => expect(sent).toEqual([{ ev: 'activity:choose', body: { choice: { activity: 'poll' } } }]));
  expect(onModal).not.toHaveBeenCalled();
});

test('an unknown command: said to me, with the commands; nothing sent', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/nimporte{Enter}');
  await vi.waitFor(() =>
    expect(useStore.getState().note).toBe(
      'Commande inconnue : /nimporte. Commandes : /activity, /hote, /credit-social, /kick, /effet.',
    ),
  );
  expect(sent).toEqual([]);
});
