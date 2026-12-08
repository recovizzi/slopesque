// @vitest-environment happy-dom
// A poll of the chat (openspec: add-poll-app, « Carte du sondage dans le chat »): its settings as pills from the start,
// who posted it, the way to its minimum, who answered (not when secret), my answer kept once sent, « Terminer » for
// its author only, closed validated or not; at the keyboard, the choices a radio group, the gradient's point moved by
// the arrows, Entrée validates.
import type { ChatPollView, MemberView } from '@slopesque/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { account, member, roomState } from '../../testing/room';

const sent: { ev: string; body: unknown }[] = [];
vi.mock('../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve({ ok: true, value: null });
  },
}));
vi.mock('./heatmap', () => ({ heatmapUrl: () => 'data:image/png;base64,heat' })); // a canvas, in the panel

const { useStore } = await import('../../app/store');
const { PollCard, pollLineClass } = await import('./PollCard');
const { Line } = await import('../chat/messages/Line');

const here = { presence: 'here', awaySince: null } as const;
const list: MemberView[] = [
  member({ id: 'lea', name: 'Léa', hue: 200, ...here }),
  member({ id: 'hugo', name: 'Hugo', hue: 30, ...here }),
  member({ id: 'tom', name: 'Tom', hue: 10, presence: 'away', awaySince: 0 }),
];
const members = new Map(list.map(m => [m.id, m]));
beforeEach(() => {
  sent.length = 0;
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({ members: list, emoji: [], host: 'hugo' }),
    clockSkew: 0,
  });
});
afterEach(() => {
  useStore.setState({ room: null, account: null });
});

const cp = (over: Partial<ChatPollView> = {}): ChatPollView => ({
  poll: { kind: 'choices', question: 'Où on mange ?', choices: ['Pizzeria', 'Japonais', 'Crêperie'], pictures: [] },
  author: 'hugo',
  secret: false,
  seconds: 300,
  deadline: Date.now() + 200_000,
  min: 2,
  count: 0,
  answered: [],
  mine: null,
  closed: false,
  validated: false,
  answers: null,
  outcome: null,
  ...over,
});
const card = (v: ChatPollView) =>
  render(
    <ul>
      <Line id={7} className={pollLineClass(v)}>
        <PollCard id={7} cp={v} members={members} me="lea" />
      </Line>
    </ul>,
  );
const text = (sel: string) => document.querySelector(sel)?.textContent;

test('open: its settings as pills, who posted it, the way to its minimum; no « Terminer » for another', () => {
  card(cp({ count: 1, answered: ['hugo'] }));
  expect(text('.chat-poll-by')).toBe('Sondage de Hugo · Choix définis');
  expect([...document.querySelectorAll('.chat-poll-pills .tag')].map(x => x.textContent)).toEqual([
    'Durée 5 min',
    'Nominatif',
    'Minimum 2 votes',
  ]);
  expect(text('.chat-poll-goal')).toBe('1 / 2 votes pour valider · 2 attendus');
  expect(text('.chat-poll-who')).toBe('Hugo ✓');
  expect(screen.getByRole('button', { name: 'Valider ma réponse' })).toHaveProperty('disabled', true);
  expect(screen.queryByRole('button', { name: 'Terminer le sondage' })).toBeNull();
});

test('mine: « Ton sondage », « Terminer » ends it; secret: who answered is not shown', async () => {
  card(
    cp({ author: 'lea', secret: true, count: 1, poll: { ...cp().poll, kind: 'gradient', choices: ['A', 'B', 'C'] } }),
  );
  expect(text('.chat-poll-by')).toBe('Ton sondage · Gradient 2D');
  expect(text('.chat-poll-pills')).toContain('Résultats secrets');
  expect(document.querySelector('.chat-poll-who')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Terminer le sondage' }));
  expect(sent).toEqual([{ ev: 'poll:end', body: { id: 7 } }]);
});

test('the choices at the keyboard: a radio group, the arrows pick, Entrée validates', async () => {
  card(cp());
  const radios = screen.getAllByRole('radio');
  expect(radios.map(r => r.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
  radios[0]!.focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(screen.getByRole('radio', { name: 'Japonais' }).getAttribute('aria-checked')).toBe('true');
  expect(document.activeElement?.textContent).toBe('Japonais');
  await userEvent.keyboard('{Enter}');
  expect(sent).toEqual([{ ev: 'poll:answer', body: { id: 7, answer: 1 } }]);
});

test('my answer stays in view once sent: checked, nothing more to validate', () => {
  card(cp({ mine: 1, count: 1, answered: ['lea'] }));
  const mine = screen.getByRole('radio', { name: 'Japonais' });
  expect([mine.getAttribute('aria-checked'), (mine as HTMLButtonElement).disabled]).toEqual(['true', true]);
  expect(text('.chat-poll-done')).toBe("Réponse envoyée ✓ — les résultats s'afficheront ici.");
  expect(screen.queryByRole('button', { name: 'Valider ma réponse' })).toBeNull();
});

test('a 2D gradient at the keyboard: 3 × → from the centre, then Entrée sends the point', async () => {
  card(
    cp({
      poll: { kind: 'gradient', question: 'Ambiance ?', choices: ['Calme', 'Jeux', 'Fête', 'Film'], pictures: [] },
    }),
  );
  const slider = screen.getByRole('slider');
  slider.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
  expect(slider.getAttribute('aria-valuetext')).toMatch(/^Jeux : \d+ %$/);
  expect(document.querySelectorAll('.g-dot.is-pending')).toHaveLength(1);
  await userEvent.keyboard('{Enter}');
  expect(sent).toEqual([{ ev: 'poll:answer', body: { id: 7, answer: [0.3, 0] } }]);
});

test('closed: validated, or the votes it missed, the results still shown', () => {
  const outcome = {
    ranked: [
      { key: '1', label: 'Japonais', ids: ['lea', 'hugo'], value: 2 },
      { key: '0', label: 'Pizzeria', ids: [], value: 0 },
      { key: '2', label: 'Crêperie', ids: [], value: 0 },
    ],
    winner: '1',
    authorEdge: false,
    tie: false,
  };
  const closed = { closed: true, count: 2, answers: { lea: 1, hugo: 1 }, outcome, answered: ['lea', 'hugo'] };
  card(cp({ ...closed, validated: true }));
  expect(text('.chat-poll-count')).toBe('Terminé · 2 réponses · validé (minimum 2 atteint)');
  expect(document.querySelector('.chat-poll-pills .tag.ok')?.textContent).toBe('Minimum 2 votes');
  expect(text('.chat-poll-pills')).toContain('Durée 5 min · terminé');
  expect(document.querySelectorAll('.bar-row')).toHaveLength(3);
  cleanup();
  card(cp({ ...closed, min: 3, validated: false }));
  expect(text('.chat-poll-count')).toBe('Terminé · 2 réponses · non validé : il a manqué des votes (2 sur 3)');
  expect(document.querySelector('.chat-poll-verdict.is-missed')).not.toBeNull();
  expect(document.querySelectorAll('.bar-row')).toHaveLength(3);
});

test('closed and secret: no chip, no name, not even for its author', () => {
  const outcome = {
    ranked: [
      { key: '1', label: 'Japonais', ids: [], value: 2 },
      { key: '0', label: 'Pizzeria', ids: [], value: 0 },
      { key: '2', label: 'Crêperie', ids: [], value: 0 },
    ],
    winner: '1',
    authorEdge: false,
    tie: false,
  };
  card(cp({ author: 'lea', secret: true, closed: true, count: 2, answers: { r0: 1, r1: 1 }, outcome, mine: 1 }));
  expect(document.querySelectorAll('.bar-row')).toHaveLength(3);
  expect(document.querySelector('[data-names]')).toBeNull();
  expect(document.querySelector('.chat-poll-who')).toBeNull();
  const shown = document.querySelector('.chat-poll')!.textContent;
  expect(shown).not.toMatch(/Hugo|Tom/);
});
