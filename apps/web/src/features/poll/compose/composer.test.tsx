// @vitest-environment happy-dom
// The Sondage's composer (openspec: add-poll-app, « Compositeur du Sondage »; remove-poll-activity): its settings start
// at 5 min, nominative, the minimum by default half of the players online (−/+ within 1 and the members), the summary under
// the button; sent with `poll:post`; then blank again, duration and secret kept, the minimum back to its default; a
// refusal said. And its pure parts (send.ts).
import type { MemberView } from '@slopesque/shared';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { account, roomState } from '../../../testing/room';

const sent: { ev: string; body: unknown }[] = [];
let answer: { ok: true; value: { id: number } } | { ok: false; error: string } = { ok: true, value: { id: 41 } };
vi.mock('../../../app/net', () => ({
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve(answer);
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));

const { useStore } = await import('../../../app/store');
const { PollComposer } = await import('./PollComposer');
const { asDuration, FIRST_SETTINGS, postBody, summary } = await import('./send');
const { emptyDraft } = await import('../model');

/** The composer as an app keeps it: its draft and settings held by its user (FIRST_SETTINGS first). */
function Kept() {
  const [draft, setDraft] = useState(() => emptyDraft()),
    [settings, setSettings] = useState(FIRST_SETTINGS);
  return <PollComposer draft={draft} onDraft={setDraft} settings={settings} onSettings={setSettings} />;
}

const here = { presence: 'here', awaySince: null } as const;
/** A text given in one paste: typed key by key, each re-renders the composer, which made the cases slow under a
 *  loaded machine; what is asserted is the text, not the keystrokes. */
const enter = async (el: HTMLElement, text: string) => {
  await userEvent.click(el);
  await userEvent.paste(text);
};
const member = (id: string, presence: 'here' | 'away' | 'gone' = 'here', ago = 120_000) =>
  ({ id, name: id, hue: 0, ...here, presence, awaySince: presence === 'here' ? null : Date.now() - ago }) as MemberView;
beforeEach(() => {
  sent.length = 0;
  answer = { ok: true, value: { id: 41 } };
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      // 5 online, 1 away since 2 min, 1 gone for 8 days: 6 active members, a minimum of 3 by default
      members: [
        member('lea'),
        member('hugo'),
        member('tom'),
        member('zoe'),
        member('max'),
        member('eve', 'away'),
        member('ola', 'gone', 8 * 86_400_000),
      ],
      stickers: [],
      emoji: [],
      host: 'hugo',
    }),
  });
});
afterEach(() => {
  useStore.setState({ room: null, account: null });
});

const field = (name: string) => document.querySelector<HTMLInputElement>(`[data-poll="${name}"]`)!;
const choice = (i: number) => document.querySelector<HTMLInputElement>(`[data-poll="choice"][data-i="${i}"]`)!;

describe('PollComposer', () => {
  test('its first settings: 5 min, nominative, the default minimum, the summary', () => {
    render(<Kept />);
    expect(screen.getByRole('heading', { name: 'Nouveau sondage' })).toBeTruthy();
    expect(field('seconds').value).toBe('300');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Résultats secrets' }).checked).toBe(false);
    expect(field('min').value).toBe('3');
    expect(document.querySelector('.poll-min-of')?.textContent).toBe('sur 6 joueurs');
    expect(screen.getByText(/^Par défaut : la moitié des 5 joueurs en ligne\./)).toBeTruthy();
    expect(document.querySelector('.poll-composer-summary')?.textContent).toMatch(
      /^Ouvert 5 min dans le chat · validé à partir de 3 votes/,
    );
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Envoyer dans le chat' }).disabled).toBe(true);
  });

  test('the minimum: − and + within 1 and the members', async () => {
    render(<Kept />);
    const plus = screen.getByRole('button', { name: 'Un vote de plus' }),
      minus = screen.getByRole('button', { name: 'Un vote de moins' });
    for (let i = 0; i < 5; i++) await userEvent.click(plus);
    expect([field('min').value, (plus as HTMLButtonElement).disabled]).toEqual(['6', true]);
    for (let i = 0; i < 7; i++) if (!(minus as HTMLButtonElement).disabled) await userEvent.click(minus);
    expect(field('min').value).toBe('1');
    expect(document.querySelector('.poll-composer-summary')?.textContent).toMatch(/validé à partir de 1 vote ·/);
  });

  test('the choices reordered at the keyboard (↑ ↓ on the handle): the sent poll follows the new order', async () => {
    render(<Kept />);
    await enter(field('question'), 'Où on mange ?');
    await enter(choice(0), 'Pizzeria');
    await enter(choice(1), 'Japonais');
    await userEvent.click(screen.getByRole('button', { name: '+ Ajouter un choix' }));
    await enter(choice(2), 'Crêperie');
    const handles = () => screen.getAllByRole('button', { name: 'Déplacer le choix' });
    expect(handles()).toHaveLength(3);
    handles()[2]!.focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect([0, 1, 2].map(i => choice(i).value)).toEqual(['Crêperie', 'Pizzeria', 'Japonais']);
    expect(document.activeElement).toBe(handles()[0]);
    expect(screen.getByRole('status').textContent).toBe('Choix 1 sur 3');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer dans le chat' }));
    expect((sent[0]!.body as { choices: string[] }).choices).toEqual(['Crêperie', 'Pizzeria', 'Japonais']);
  });

  test('sent into the chat, then blank again: duration and secret kept, the minimum back to its default', async () => {
    render(<Kept />);
    await enter(field('question'), 'Où on mange ?');
    await enter(choice(0), 'Pizzeria');
    await enter(choice(1), 'Japonais');
    await userEvent.selectOptions(document.querySelector<HTMLSelectElement>('[data-poll="seconds"]')!, '1800');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Résultats secrets' }));
    await userEvent.click(screen.getByRole('button', { name: 'Un vote de plus' }));
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer dans le chat' }));
    expect(sent).toEqual([
      {
        ev: 'poll:post',
        body: {
          kind: 'choices',
          question: 'Où on mange ?',
          choices: ['Pizzeria', 'Japonais'],
          pictures: [null, null],
          seconds: 1800,
          secret: true,
          min: 4,
        },
      },
    ]);
    expect([field('question').value, choice(0).value, choice(1).value]).toEqual(['', '', '']);
    expect([field('seconds').value, field('min').value]).toEqual(['1800', '3']);
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Résultats secrets' }).checked).toBe(true);
  });

  test('a refusal is said, the poll kept', async () => {
    answer = { ok: false, error: 'Doucement : trop de sondages.' };
    render(<Kept />);
    await enter(field('question'), 'Encore ?');
    await enter(choice(0), 'Oui');
    await enter(choice(1), 'Non');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer dans le chat' }));
    expect(screen.getByText('Doucement : trop de sondages.')).toBeTruthy();
    expect(field('question').value).toBe('Encore ?');
  });
});

describe('send.ts', () => {
  test('a duration of the list, else 5 min; the first settings; the summary; the intent', () => {
    expect([asDuration(3600), asDuration(42)]).toEqual([3600, 300]);
    expect(FIRST_SETTINGS).toEqual({ seconds: 300, secret: false, min: null });
    expect(summary({ seconds: 3600, secret: false, min: null }, 1)).toBe(
      'Ouvert 1 h dans le chat · validé à partir de 1 vote',
    );
    const d = { ...emptyDraft('free'), question: 'Un mot ?' };
    expect(postBody(d, { seconds: 300, secret: false, min: null })).toEqual({
      kind: 'free',
      question: 'Un mot ?',
      choices: [],
      pictures: [],
      seconds: 300,
      secret: false,
      min: null,
    });
  });
});
