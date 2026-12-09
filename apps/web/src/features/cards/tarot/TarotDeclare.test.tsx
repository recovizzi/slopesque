// @vitest-environment happy-dom
// My side of the Tarot's table after the bidding (TarotMe.tsx, TarotDeclare.tsx, TarotEcart.tsx), openspec
// refactor-architecture card-games: the chelem confirmed before it is sent, a poignée as a piece with the engine's
// trumps fanned (hidden from a reader, said in its name), my own King to call marked « seul », the écart's pile (a card
// to it and back, its count, « Faire l'écart » when full), the markup the e2e reads.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Tarot as TA } from '@slopesque/engines';
import { TarotMe } from './TarotMe';

afterEach(() => {
  vi.unstubAllGlobals();
});
beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true })));
const DECK = new Map(TA.deck().map(c => [c.id, c]));
const cards = (ids: string) => TA.sortHand(ids.split(' ').map(id => ({ ...DECK.get(id)! })));

/** A table where I took (`me`), in this phase, with this hand. */
function table(seats: number, hand: string, phase: TA.Tarot['phase'], chien = '') {
  const ids = ['me', 'b', 'c', 'd', 'e'].slice(0, seats),
    t = TA.deal(ids, null);
  for (const id of ids) t.hands[id] = [];
  t.hands.me = cards(hand + (chien ? ` ${chien}` : ''));
  t.chien = chien ? cards(chien) : [];
  Object.assign(t, { phase, taker: 'me', bid: 'garde', turn: 'me' });
  return t;
}
function setup(t: TA.Tarot) {
  const send = vi.fn();
  render(
    <TarotMe
      t={t}
      me="me"
      name={s => s}
      act={{ send, join: vi.fn(), leave: vi.fn(), deal: vi.fn(), kick: vi.fn(), rules: vi.fn() }}
    />,
  );
  return send;
}
const HAND_4 = 'S3 S7 S10 S13 H1 H5 H14 D2 D9 D12 C4 C8 C11 T1 T6 T8 T13 T17';

describe('the chelem', () => {
  test('asked first: nothing sent; « Annuler » closes; confirmed, sent once', () => {
    const send = setup(table(4, HAND_4, 'play'));
    fireEvent.click(document.querySelector('[data-action="tarot-chelem"]')!);
    const ask = screen.getByRole('alertdialog', { name: 'Annoncer un chelem ?' });
    expect(ask.classList.contains('tarot-chelem-confirm')).toBe(true);
    expect(ask.textContent).toContain('Tous les plis : +400 si tu les fais, −200 sinon. Tu entames.');
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(within(ask).getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector('[data-action="tarot-chelem"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Annoncer le chelem' }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('tarot:announce-chelem');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('a poignée', () => {
  test("a piece named with all of it; the engine's trumps fanned, hidden from a reader; sent by its level", () => {
    const send = setup(table(4, 'S3 S7 H1 H5 D2 D9 C4 C11 T1 T2 T4 T6 T8 T11 T13 T15 T17 T20', 'play'));
    const b = document.querySelector<HTMLButtonElement>('[data-action="tarot-handful"][data-v="1"]')!;
    expect(b.getAttribute('aria-label')).toBe(
      'Montrer une simple poignée : 20 points pour le camp qui gagne la donne ; 10 atouts montrés : 1, 2, 4, 6, 8, 11, 13, 15, 17 et 20',
    );
    expect(b.querySelector('.handful-name')?.textContent).toBe('Simple poignée');
    expect(b.querySelector('.handful-count')?.textContent).toBe('10 atouts');
    expect(b.querySelector('.chip-v')?.textContent).toBe('+20');
    const peek = b.querySelector('.handful-peek')!;
    expect(peek.getAttribute('aria-hidden')).toBe('true');
    expect([...peek.querySelectorAll('b')].map(x => x.textContent)).toEqual('1 2 4 6 8 11 13 15 17 20'.split(' '));
    fireEvent.click(b);
    expect(send).toHaveBeenCalledWith('tarot:announce-handful', { level: 1 });
  });
});

describe('the call at 5', () => {
  test('my own King: « seul », and said in its name', () => {
    setup(table(5, 'S7 S10 S13 H1 H14 D2 D9 C4 C11 T1 T8 T13 T17 T21 EX', 'call'));
    const kings = [...document.querySelectorAll<HTMLButtonElement>('[data-action="tarot-call"]')];
    expect(kings.map(k => k.dataset.v)).toEqual(['S14', 'H14', 'C14', 'D14']);
    const mine = kings.find(k => k.dataset.v === 'H14')!;
    expect(mine.getAttribute('aria-label')).toBe(
      'Appeler le Roi de cœur — il est dans ta main : tu joues seul contre 4',
    );
    expect(mine.querySelector('.call-alone')?.textContent).toBe('seul');
    expect(kings.filter(k => k.querySelector('.call-alone'))).toHaveLength(1);
  });
});

describe('the écart', () => {
  const pile = () => screen.getByRole('group', { name: /^Ton écart/ });
  const fan = () => [...document.querySelectorAll<HTMLElement>('.cg-hand [data-card]')].map(c => c.dataset.card);
  test('a card to the pile and back; « Faire l’écart » when it is full, with its cards', () => {
    const send = setup(table(4, HAND_4, 'dog', 'S1 H12 D14 C6 T3 T19'));
    expect(pile().getAttribute('aria-label')).toBe('Ton écart : 0 carte sur 6');
    expect(pile().querySelectorAll('.tarot-ecart-free')).toHaveLength(6);
    fireEvent.click(document.querySelector('.cg-hand [data-card="S7"]')!);
    expect(fan()).not.toContain('S7');
    expect(pile().getAttribute('aria-label')).toBe('Ton écart : 1 carte sur 6');
    expect(pile().textContent).toContain('1 / 6');
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre le 7 de pique' }));
    expect(fan()).toContain('S7');
    expect(pile().getAttribute('aria-label')).toBe('Ton écart : 0 carte sur 6');
    for (const id of ['S3', 'S7', 'D2', 'D9', 'C4', 'C8', 'C11'])
      // the seventh: no room left
      fireEvent.click(document.querySelector(`.cg-hand [data-card="${id}"]`)!);
    expect(fan()).toContain('C11');
    const go = document.querySelector<HTMLButtonElement>('[data-action="tarot-ecart"]')!;
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    expect(send).toHaveBeenCalledWith('tarot:discard', { cards: ['S3', 'S7', 'D2', 'D9', 'C4', 'C8'] });
  });
  test('a King or a bout: stays in the hand, greyed', () => {
    setup(table(4, HAND_4, 'dog', 'S1 H12 D14 C6 T3 T19'));
    fireEvent.click(document.querySelector('.cg-hand [data-card="H14"]')!);
    expect(fan()).toContain('H14');
    expect(document.querySelector('.cg-hand [data-card="H14"]')!.classList.contains('is-off')).toBe(true);
  });
  test('the motion: the card slides from where it was (none with reduced motion)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const slide = vi.fn(),
      animate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = slide;
    const box = { left: 0, top: 0, width: 40, height: 56, right: 40, bottom: 56, x: 0, y: 0, toJSON: () => ({}) };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(box as DOMRect);
    setup(table(4, HAND_4, 'dog', 'S1 H12 D14 C6 T3 T19'));
    fireEvent.click(document.querySelector('.cg-hand [data-card="S7"]')!);
    expect(slide).toHaveBeenCalledTimes(1);
    expect(slide.mock.calls[0]![0]).toEqual([
      { translate: '0px 0px', scale: '1' },
      { translate: '0 0', scale: '1' },
    ]);
    vi.restoreAllMocks();
    HTMLElement.prototype.animate = animate;
  });
});
