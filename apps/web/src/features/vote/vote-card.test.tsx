// @vitest-environment happy-dom
// A vote in the chat (openspec: chat-activity, Votes dans le chat): its question and count, Oui / Non for a player
// connected at its start (mine ticked), why I cannot vote, the result once over, the server's refusal in the note.
import type { Vote } from '@slopesque/engines';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { member } from '../../testing/room';
import { Line } from '../chat/messages/Line';
import { VoteCard, voteLineClass } from './Vote';

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../app/net', () => net);

const MEMBERS = new Map([member({ id: 'lea', name: 'Léa' }), member({ id: 'hugo', name: 'Hugo' })].map(m => [m.id, m]));
const vote = (over: Partial<Vote> = {}): Vote => ({
  kind: 'activity',
  by: 'hugo',
  label: 'propose de passer au Tarot',
  yesVoters: [],
  noVoters: [],
  voters: ['lea', 'hugo', 'zoe'],
  deadline: Date.now() + 60_000,
  ...over,
});
const line = (v: Vote, me = 'lea') => (
  <ul>
    <Line id={4} className={voteLineClass(v)}>
      <VoteCard id={4} v={v} members={MEMBERS} me={me} />
    </Line>
  </ul>
);
const card = (v: Vote, me = 'lea') => render(line(v, me));

beforeEach(() => {
  net.request.mockReset().mockResolvedValue({ ok: true, value: null });
  useStore.setState({ note: '', clockSkew: 0 });
});

test('open: who proposes, the count and what it needs, Oui and Non that vote', async () => {
  const user = userEvent.setup();
  card(vote({ yesVoters: ['hugo'] }));
  expect(screen.getByText(/Hugo/)).toBeTruthy();
  expect(screen.getByText(/propose de passer au Tarot/)).toBeTruthy();
  expect(screen.getByText('Oui 1 · Non 0 · il faut 2 votes pour que ça compte (3 connectés)')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Oui' }));
  expect(net.request).toHaveBeenLastCalledWith('vote:cast', { id: 4, yes: true });
  await user.click(screen.getByRole('button', { name: 'Non' }));
  expect(net.request).toHaveBeenLastCalledWith('vote:cast', { id: 4, yes: false });
});

test('my vote is shown ticked; « Toi » names me as the one who proposed', () => {
  card(vote({ by: 'lea', noVoters: ['lea'] }));
  expect(screen.getByRole('button', { name: /Non/ }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Oui' }).getAttribute('aria-pressed')).toBe('false');
  expect(screen.getByText('Toi')).toBeTruthy();
});

test('not a voter: the reason is said (absent at its start, or the target), no buttons', () => {
  const { unmount } = card(vote({ voters: ['hugo', 'zoe'] }));
  expect(screen.getByText('Absent à son lancement : tu ne votes pas.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Oui' })).toBeNull();
  unmount();
  card(vote({ voters: ['hugo', 'zoe'], target: 'lea' }));
  expect(screen.getByText('Ce vote te concerne : tu ne votes pas.')).toBeTruthy();
});

test('over: the result replaces the buttons and the time left', () => {
  const { container, rerender } = card(vote({ result: 'yes', yesVoters: ['lea', 'hugo'] }));
  expect(screen.getByText('Accepté')).toBeTruthy();
  expect(screen.queryByTitle('Temps restant')).toBeNull();
  expect(container.querySelector('li')!.className).toContain('is-yes');
  rerender(line(vote({ result: 'quorum', yesVoters: ['hugo'] })));
  expect(screen.getByText('Pas assez de votes : 1 sur 2')).toBeTruthy();
  rerender(line(vote({ result: 'cancelled' })));
  expect(screen.getByText('Annulé (le serveur a redémarré)')).toBeTruthy();
});

test('a refused vote is said in the store’s note', async () => {
  const user = userEvent.setup();
  net.request.mockResolvedValue({ ok: false, error: 'Vote terminé.' });
  card(vote());
  await user.click(screen.getByRole('button', { name: 'Oui' }));
  await vi.waitFor(() => expect(useStore.getState().note).toBe('Vote terminé.'));
});
