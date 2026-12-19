// @vitest-environment happy-dom
// A published book's card in the chat (chat-line.tsx; book-publish « La carte d'un livre dans le chat »): online, its
// cover, title, author and pages, its end in a badge, « Lire » (the chat's link menu) and « Copier le lien »; at three
// days or less, « Encore 2 jours en ligne » in the waiting tone, then « Dernier jour en ligne »; offline — the server
// says so, or its end has passed by the server's clock —, no cover, nothing to open nor copy; quoted « Livre · titre »;
// in the chat's line as a player's message; light (nothing of the publication nor of the book's engine loads with it).
import type { BookCardView, MessageView } from '@slopesque/shared';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account, member, message, roomState } from '../../testing/room';
import { ListAlone } from '../chat/messages/list.testing';
import { quoteParts } from '../chat/model';
import { BookChatCard, OFFLINE } from './chat-line';
import { shortDay } from './dates';

// nothing heavy with the panel: a line that reached the publication, the book's model or its engine would fail here
vi.mock('./publish', () => {
  throw new Error('the publication loaded with the chat');
});
vi.mock('./publish/Share', () => {
  throw new Error('the publication loaded with the chat');
});
vi.mock('@slopesque/book', () => {
  throw new Error("the book's model loaded with the chat");
});
vi.mock('@slopesque/book-reader', () => {
  throw new Error("the book's engine loaded with the chat");
});

const DAY = 86_400_000;
const card = (over: Partial<BookCardView> = {}): BookCardView => ({
  url: 'https://books.example/pipo/',
  title: 'Pipo le petit nuage',
  author: 'Tata Léa',
  pageCount: 24,
  cover: 'https://books.example/pipo/cover.webp?v=1',
  until: Date.now() + 20 * DAY,
  offline: false,
  ...over,
});
const shown = (b: BookCardView, onLink = vi.fn()) => render(<BookChatCard b={b} onLink={onLink} />).container;

afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null, clockSkew: 0 });
});

describe("a book's card in the chat", () => {
  it('online: its cover, title, author and pages, its end, « Lire » and « Copier le lien »', async () => {
    const b = card();
    const onLink = vi.fn();
    const c = shown(b, onLink);
    expect(screen.getByRole('img', { name: 'Couverture de « Pipo le petit nuage »' }).getAttribute('src')).toBe(
      b.cover,
    );
    expect(screen.getByText('Pipo le petit nuage')).toBeTruthy();
    expect(screen.getByText('Tata Léa · 24 pages')).toBeTruthy();
    const badge = screen.getByText(`En ligne jusqu’au ${shortDay(new Date(b.until))}`);
    expect(badge.closest('.tag')?.className).toContain('ok');
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    expect(onLink).toHaveBeenCalledWith(b.url, screen.getByRole('button', { name: 'Lire' }));
    expect(screen.getByRole('button', { name: 'Copier le lien' })).toBeTruthy();
    expect(c.querySelector('.bk-chat-card.is-offline')).toBeNull();
  });

  it('at three days or less: « Encore N jours en ligne » in the waiting tone, then « Dernier jour en ligne »', () => {
    shown(card({ until: Date.now() + 2 * DAY - 60_000 }));
    expect(screen.getByText('Encore 2 jours en ligne').closest('.tag')?.className).toContain('wait');
    cleanup();
    shown(card({ until: Date.now() + 3 * DAY - 60_000 }));
    expect(screen.getByText('Encore 3 jours en ligne')).toBeTruthy();
    cleanup();
    shown(card({ until: Date.now() + 5 * 3_600_000 }));
    expect(screen.getByText('Dernier jour en ligne').closest('.tag')?.className).toContain('wait');
    expect(screen.getByRole('button', { name: 'Lire' })).toBeTruthy();
  });

  it('offline as the server says: no cover, its title greyed, nothing to open nor copy', () => {
    const c = shown(card({ offline: true, cover: null }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(c.querySelector('.bk-chat-cover.is-empty')).not.toBeNull();
    expect(c.querySelector('.bk-chat-card.is-offline')).not.toBeNull();
    expect(screen.getByText(OFFLINE)).toBeTruthy();
    expect(screen.getByText('Tata Léa · 24 pages')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offline once its end has passed by the server’s clock, before the server says it', () => {
    useStore.setState({ clockSkew: 2 * DAY }); // this device is two days late
    const c = shown(card({ until: Date.now() + DAY }));
    expect(screen.getByText(OFFLINE)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(c.querySelector('.bk-chat-card.is-offline')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Lire' })).toBeNull();
  });

  it('quoted « Livre · titre »', () => {
    expect(quoteParts({ kind: 'book', text: 'Pipo le petit nuage' })).toEqual([
      { kind: 'plain', text: 'Livre' },
      { kind: 'plain', text: ' · ' },
      { kind: 'text', text: 'Pipo le petit nuage' },
    ]);
  });

  it('in the chat: a message of its author, « Lire » opening the menu of links', async () => {
    const m = message({ id: 3, from: 'lea', kind: 'book', text: 'Pipo le petit nuage', data: { book: card() } });
    useStore.setState({
      account: account({ id: 'hugo', name: 'Hugo' }),
      room: roomState({
        members: [member({ id: 'lea', name: 'Léa' }), member({ id: 'hugo', name: 'Hugo' })],
        chat: { messages: [m as MessageView], more: false, start: 'begin', after: null },
      }),
    });
    const { container } = render(<ListAlone />);
    const line = container.querySelector<HTMLElement>('li[data-msg="3"]')!;
    expect(line.className).toBe('msg has-book');
    expect(within(line).getByText('Léa')).toBeTruthy();
    await userEvent.click(within(line).getByRole('button', { name: 'Lire' }));
    expect(await screen.findByRole('menuitem', { name: /Ouvrir dans le navigateur intégré/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Ouvrir dans un nouvel onglet/ })).toBeTruthy();
  });
});
