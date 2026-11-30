// @vitest-environment happy-dom
// « @ » in the chat's field (openspec: add-mentions): the room's members suggested by their current name (not me), Tab
// or Entrée writes « @name », and the message leaves with who it mentions — the member taken, over a namesake.
// « @everyone » and « @activity » first, with their meaning; « @activity » only when the activity has participants.
import type { AccountView, CardsView, MemberView, Presence, RoomState } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const sent: { ev: string; body: unknown }[] = [];
vi.mock('../../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve({ ok: true, value: null });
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

const member = (id: string, name: string, hue: number, presence: Presence = 'away') =>
  ({ id, name, hue, photo: null, presence }) as MemberView;

beforeEach(() => {
  sent.length = 0;
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat' | 'activity' | 'cards'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [
      member('lea', 'Léa', 200),
      member('hugo', 'Hugo', 30),
      member('hugo2', 'Hugo', 90),
      member('zoe', 'Zoé', 120),
    ],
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
  });
});
afterEach(() => {
  cleanup();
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
      startEdit={() => {}}
      custom={[]}
      onModal={() => {}}
    />
  );
}

test('« @ » suggests the members but me; Tab writes the one chosen; the message carries who it mentions', async () => {
  const user = userEvent.setup();
  render(<Field />);
  const field = screen.getByPlaceholderText(/Écrire un message/);
  await user.type(field, 'salut @');
  const options = () => screen.getAllByRole('option').map(o => o.textContent);
  expect(options()).toEqual(['@everyonetout le salon', 'H@Hugo', 'H@Hugo', 'Z@Zoé']); // no one present: no @activity
  await user.type(field, 'z');
  expect(options()).toEqual(['Z@Zoé']);
  await user.keyboard('{Tab}');
  expect(field).toHaveProperty('value', 'salut @Zoé ');
  // the second « Hugo » taken from the list: he is the one meant, not his namesake
  await user.type(field, 'et @hu');
  await user.keyboard('{ArrowDown}{Enter}');
  expect(field).toHaveProperty('value', 'salut @Zoé et @Hugo ');
  fireEvent.submit(field.closest('form')!);
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({
    ev: 'chat:send',
    body: {
      text: 'salut @Zoé et @Hugo',
      replyTo: null,
      mentions: [
        { id: 'zoe', at: 6 },
        { id: 'hugo2', at: 14 },
      ],
    },
  });
});

test('« @activity »: the members present, or the players seated at a card table; « @everyone » sent', async () => {
  const user = userEvent.setup();
  const set = (patch: Partial<RoomState>) => useStore.setState({ room: { ...useStore.getState().room!, ...patch } });
  set({ members: [member('lea', 'Léa', 200, 'here'), member('zoe', 'Zoé', 120, 'here')] });
  render(<Field />);
  const field = screen.getByPlaceholderText(/Écrire un message/);
  const options = () => screen.getAllByRole('option').map(o => o.textContent);
  await user.type(field, '@');
  expect(options()).toEqual(['@everyonetout le salon', '@activityles membres présents', 'Z@Zoé']);
  await user.clear(field);
  // a card table: Zoé watches, Hugo is seated (away, he keeps his seat), a robot on the other
  const seat = (user: string | null) => ({ id: `s-${user}`, user, credit: null, bot: 'Pixel' });
  set({
    activity: { activity: 'cards', cardGame: 'tdc', players: null },
    cards: { seats: [seat('hugo'), seat(null)] } as CardsView,
  });
  await user.type(field, '@');
  expect(options().slice(0, 2)).toEqual(['@everyonetout le salon', '@activityles joueurs à la table']);
  await user.clear(field);
  set({ cards: { seats: [seat('lea'), seat(null)] } as CardsView }); // only me seated: no @activity
  await user.type(field, '@');
  expect(options()[0]).toBe('@everyonetout le salon');
  expect(options()).not.toContain('@activityles joueurs à la table');
  await user.type(field, 'ev{Tab}go');
  expect(field).toHaveProperty('value', '@everyone go');
  fireEvent.submit(field.closest('form')!);
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]!.body).toEqual({ text: '@everyone go', replyTo: null, mentions: [{ special: 'everyone', at: 0 }] });
});

test('Tab puts the caret after the name taken at once, not a frame later: the next key lands there', async () => {
  const user = userEvent.setup();
  render(<Field />);
  const field = screen.getByPlaceholderText<HTMLInputElement>(/Écrire un message/);
  await user.type(field, 'à ce soir');
  await user.type(field, '@z', { initialSelectionStart: 2, initialSelectionEnd: 2 });
  fireEvent.keyDown(field, { key: 'Tab' }); // no frame runs between this key and the next
  expect(field.value).toBe('à @Zoé ce soir');
  expect(field.selectionStart).toBe('à @Zoé '.length);
  await user.clear(field); // the draft is kept on the device: none left for the next test
});

test("a message without a member's name sends an empty list of mentions", async () => {
  const user = userEvent.setup();
  render(<Field />);
  const field = screen.getByPlaceholderText(/Écrire un message/);
  await user.type(field, 'écris à lea@exemple.fr{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]!.body).toEqual({ text: 'écris à lea@exemple.fr', mentions: [], replyTo: null });
});
