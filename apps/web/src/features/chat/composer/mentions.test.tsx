// @vitest-environment happy-dom
// « @ » in the chat's field (openspec: add-mentions): the room's members suggested by their current name (not me), Tab
// or Entrée writes « @name », and the message leaves with who it mentions — the member taken, over a namesake.
import type { AccountView, MemberView, RoomState } from '@slopesque/shared';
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

const member = (id: string, name: string, hue: number) => ({ id, name, hue, photo: null }) as MemberView;

beforeEach(() => {
  sent.length = 0;
  const room: Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'> = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [
      member('lea', 'Léa', 200),
      member('hugo', 'Hugo', 30),
      member('hugo2', 'Hugo', 90),
      member('zoe', 'Zoé', 120),
    ],
    emoji: [],
    scope: '',
    chat: { messages: [], hasMore: false, start: 'begin' },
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
  expect(options()).toEqual(['H@Hugo', 'H@Hugo', 'Z@Zoé']);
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

test("a message without a member's name sends no mentions", async () => {
  const user = userEvent.setup();
  render(<Field />);
  const field = screen.getByPlaceholderText(/Écrire un message/);
  await user.type(field, 'écris à lea@exemple.fr{Enter}');
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]!.body).toEqual({ text: 'écris à lea@exemple.fr', replyTo: null });
});
