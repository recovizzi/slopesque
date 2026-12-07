// @vitest-environment happy-dom
// The chat's commands in its field (openspec: chat-activity, Commandes du chat): « / » lists them; after « /activity »,
// « menu » comes first and, taken (Entrée or a click), opens the window of the activities at once, the field emptied,
// nothing sent; a command written out leaves with Entrée although a suggestion shows; an unknown one is said to me;
// one that doesn't serve here is not listed, and refused with its reason (openspec: update-chat-commands, decision 10).
import type { CardsView, RoomState } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { RichInputHandle } from '../../../design';
import { chatField, valueOf } from './field.testing';
import { account, member, roomState } from '../../../testing/room';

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
  const here = { presence: 'here', awaySince: null } as const;
  const room: Pick<
    RoomState,
    'room' | 'members' | 'emoji' | 'scope' | 'chat' | 'activity' | 'cards' | 'hostId' | 'disk'
  > = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [
      member({ id: 'lea', name: 'Léa', hue: 200, ...here }),
      member({ id: 'hugo', name: 'Hugo', hue: 30, ...here }),
    ],
    hostId: 'hugo',
    emoji: [],
    scope: '',
    chat: { messages: [], hasMore: false, start: 'begin', since: null },
    activity: { activity: 'chat' },
    cards: {
      seats: [] as CardsView['seats'],
      round: false,
      late: null,
      settings: { tdc: 4, tarot: 4, holdem: 6, coinche: 4 },
    } as CardsView,
    disk: { rules: { mode: 'ray' }, pending: null } as RoomState['disk'],
  };
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState(room),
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
  const ref = useRef<RichInputHandle>(null),
    files = useAttachments(ref, []);
  return (
    <Composer
      inputRef={ref}
      files={files}
      replyTo={null}
      setReplyTo={() => {}}
      edit={null}
      setEdit={() => {}}
      startEdit={() => {}}
      custom={[]}
      onModal={onModal}
    />
  );
}
const field = chatField;
const options = () => screen.queryAllByRole('option').map(o => o.textContent);

test('« / » lists the commands serving here with what they do: no /hote (Hugo hosts, here), no /kick', async () => {
  render(<Field />);
  await userEvent.setup().type(field(), '/');
  const codes = screen.getAllByRole('option').map(o => o.querySelector('.sg-code')?.textContent);
  expect(codes).toEqual(['/activity', '/apps', '/credit-social', '/effet']);
});

test('a command that does not serve here, written out: its reason said to me, nothing sent', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/k');
  expect(options()).toEqual([]);
  await user.type(field(), 'ick{Enter}');
  await vi.waitFor(() => expect(useStore.getState().note).toBe('/kick ne sert que pendant une partie de cartes.'));
  await user.type(field(), '/hote{Enter}');
  await vi.waitFor(() =>
    expect(useStore.getState().note).toBe("L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min."),
  );
  expect(sent).toEqual([]);
});

test('« /activity » then a space: « menu » first; Entrée opens the window at once, the field emptied, nothing sent', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/activity ');
  expect(options()[0]).toBe('menuouvrir le menu des activités');
  // the Chat, played now, is not suggested: choosing it would change nothing
  expect(options().slice(1, 3)).toEqual(['demi-disqueDemi-disque : Rayon libre, Amphithéâtre', 'rouletteRoulette']);
  await user.keyboard('{Enter}');
  expect(onModal).toHaveBeenCalledWith({ kind: 'activity', at: null, game: null });
  expect(valueOf(field())).toBe('');
  expect(sent).toEqual([]);
  expect(options()).toEqual([]);
});

test('« menu » clicked (by a player who is not the host): the same window, its alias kept', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/activité m');
  expect(options()).toEqual(['menuouvrir le menu des activités']);
  fireEvent.mouseDown(screen.getByRole('option'));
  await vi.waitFor(() => expect(onModal).toHaveBeenCalledWith({ kind: 'activity', at: null, game: null }));
  expect(valueOf(field())).toBe('');
  expect(sent).toEqual([]);
});

test('a choice written out leaves with Entrée, a suggestion showing; Tab takes the suggestion', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/activity car');
  await user.keyboard('{Tab}');
  expect(valueOf(field())).toBe('/activity cartes ');
  await user.clear(field());
  await user.type(field(), '/activity roulette');
  expect(options()).toEqual(['rouletteRoulette']);
  await user.keyboard('{Enter}');
  await vi.waitFor(() => expect(sent).toEqual([{ ev: 'activity:choose', body: { choice: { activity: 'wheel' } } }]));
  expect(onModal).not.toHaveBeenCalled();
});

test('an unknown command: said to me, with the commands; nothing sent', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.type(field(), '/nimporte{Enter}');
  await vi.waitFor(() =>
    expect(useStore.getState().note).toBe(
      'Commande inconnue : /nimporte. Commandes : /activity, /apps, /credit-social, /effet.',
    ),
  );
  expect(sent).toEqual([]);
});
