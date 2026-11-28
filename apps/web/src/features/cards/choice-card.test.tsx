// @vitest-environment happy-dom
// A choice as a card (ChoiceCard, Stamp) and the Tarot's contracts on it (TarotBid.tsx: BidCards), openspec
// refactor-architecture « Barre d'enchères du Tarot »: real buttons named with every detail, the markup the e2e reads
// (data-action="tarot-bid", data-v), DEAL and CANCEL, the half-cards out of the way, the bid played then sent.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ChoiceCard, ChoiceHand } from './ChoiceCard';
import { Stamp } from './Stamp';
import { BidCards, DogMark } from './tarot/TarotBid';

afterEach(cleanup);
const ALL = ['pass', 'prise', 'garde', 'sans', 'contre'] as const;
const bids = () => [...document.querySelectorAll<HTMLButtonElement>('[data-action="tarot-bid"]')];

describe('a choice card', () => {
  const details = [
    { id: 'a', text: '×2' },
    { id: 'b', text: '51 pts' },
  ];
  test('full: a button named by `label`, its name and points on it', () => {
    render(<ChoiceCard name="Garde" label="Garde : tout" details={details} at={{ i: 1, n: 4 }} onClick={vi.fn()} />);
    const b = screen.getByRole('button', { name: 'Garde : tout' });
    expect(b.className).toBe('choice-card is-full');
    expect(b.getAttribute('style')).toContain('--tilt: -0.5');
    expect([...b.querySelectorAll('.choice-point')].map(p => p.textContent)).toEqual(['×2', '51 pts']);
    expect(b.querySelector('.choice-details')).toBeNull();
  });
  test('compact: its two corners; the details on half-cards, hidden from a reader, never clicked', () => {
    render(
      <ChoiceCard layout="compact" name="Garde" corner="51 pts" label="x" details={details} at={{ i: 0, n: 4 }} />,
    );
    const b = screen.getByRole('button', { name: 'x' });
    expect(b.querySelector('.choice-card-name')?.textContent).toBe('Garde');
    expect(b.querySelector('.choice-card-corner')?.textContent).toBe('51 pts');
    expect(b.querySelector('.choice-details')?.getAttribute('aria-hidden')).toBe('true');
    expect(b.querySelectorAll('.choice-detail')).toHaveLength(2);
  });
  test('cancelled: CANCEL over DEAL, no half-cards', () => {
    render(
      <ChoiceCard layout="compact" name="P" label="x" details={details} at={{ i: 0, n: 1 }} dealt cancelled disabled />,
    );
    const b = screen.getByRole('button', { name: 'x' });
    expect(b.className).toBe('choice-card is-compact is-dealt is-cancelled');
    expect([...b.querySelectorAll('.stamp')].map(s => s.className)).toEqual(['stamp stamp-round', 'stamp stamp-band']);
    expect(b.querySelector('.choice-details')).toBeNull();
  });
  test('a hand: a named group', () => {
    render(
      <ChoiceHand label="Contrats" arriving>
        {null}
      </ChoiceHand>,
    );
    expect(screen.getByRole('group', { name: 'Contrats' }).className).toBe('choice-hand is-arriving');
  });
});

describe('a stamp', () => {
  test('its word, its own ink filter, hidden from a reader', () => {
    const two = html(
      <>
        <Stamp word="DEAL" shape="round" />
        <Stamp word="DEAL" shape="round" />
      </>,
    );
    const ids = [...two.matchAll(/<filter id="([^"]+)"/g)].map(m => m[1]);
    expect(new Set(ids).size).toBe(2);
    expect(two).toContain(`filter="url(#${ids[0]})"`);
    expect(two).toMatch(/^<span class="stamp stamp-round" aria-hidden="true">/);
    expect(html(<Stamp word="CANCEL" shape="band" />)).toMatch(/class="stamp-word">CANCEL</);
  });
});

describe('the Tarot: the contracts as cards', () => {
  test('the chien: face up, face down, face down going away', () => {
    expect(html(<DogMark fate="taken" />).match(/dog-card up/g)).toHaveLength(3);
    expect(html(<DogMark fate="counted" />)).not.toContain('dog-away');
    expect(html(<DogMark fate="defence" />)).toContain('dog-away');
  });
  test('my turn, nothing bid: Passe and four contracts, named with every detail', () => {
    render(<BidCards bouts={1} open={ALL} said={null} best={null} onBid={vi.fn()} />);
    expect(bids().map(b => [b.dataset.v, b.disabled])).toEqual([
      ['prise', false],
      ['garde', false],
      ['sans', false],
      ['contre', false],
      ['pass', false],
    ]);
    expect(bids().map(b => b.getAttribute('aria-label'))).toEqual([
      'Prise : multiplie par 1, 51 points avec 1 bout, tu prends le chien',
      'Garde : multiplie par 2, 51 points avec 1 bout, tu prends le chien',
      'Garde sans : multiplie par 4, 51 points avec 1 bout, le chien compte pour toi sans être vu',
      'Garde contre : multiplie par 6, 51 points avec 1 bout, le chien va à la défense sans être vu',
      null,
    ]);
    expect(screen.getByRole('button', { name: 'Passe' }).className).toContain('btn');
    expect(document.querySelector('.choice-hand')?.className).toBe('choice-hand is-arriving');
  });
  test('after a Garde sans by Léa: three CANCEL, Garde contre open; not my turn: who speaks', () => {
    const best = { bid: 'sans' as const, by: 'Léa' };
    render(<BidCards bouts={2} open={['pass', 'contre']} said={null} best={best} onBid={vi.fn()} />);
    expect(bids().map(b => [b.dataset.v, b.disabled, !!b.querySelector('.stamp-band')])).toEqual([
      ['prise', true, true],
      ['garde', true, true],
      ['sans', true, true],
      ['contre', false, false],
      ['pass', false, false],
    ]);
    cleanup();
    render(<BidCards bouts={2} open={[]} said="pass" best={best} waiting="Malo" onBid={vi.fn()} />);
    expect(bids().every(b => b.disabled)).toBe(true);
    expect(document.querySelector('.tarot-bid .cg-hint')?.textContent).toBe('Tu as passé · Malo parle…');
  });
});

describe('the Tarot: a contract played', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  test('its pop and its DEAL first, the bid sent after, the cards out of reach meanwhile', async () => {
    const { TarotBidBar } = await import('./tarot/TarotBid');
    const { Tarot: TA } = await import('@slopesque/engines');
    const t = TA.deal(['me', 'b', 'c', 'd'], null),
      send = vi.fn();
    render(
      <TarotBidBar
        t={t}
        me="me"
        bouts={1}
        name={s => s}
        act={{ send, join: vi.fn(), kick: vi.fn(), rules: vi.fn() }}
      />,
    );
    fireEvent.click(document.querySelector('[data-v="garde"]')!);
    const garde = document.querySelector<HTMLButtonElement>('[data-v="garde"]')!;
    expect([garde.className, !!garde.querySelector('.stamp-round'), send.mock.calls.length]).toEqual([
      'choice-card is-compact is-dealt is-playing',
      true,
      0,
    ]);
    expect(bids().every(b => b.disabled)).toBe(true);
    act(() => void vi.advanceTimersByTime(300));
    expect(send).toHaveBeenCalledWith('tarot:bid', { bid: 'garde' });
    fireEvent.click(document.querySelector('[data-v="pass"]')!); // disabled: nothing
    expect(send).toHaveBeenCalledTimes(1);
  });
  test('reduced motion: sent at once; Passe always at once', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { TarotBidBar } = await import('./tarot/TarotBid');
    const { Tarot: TA } = await import('@slopesque/engines');
    const send = vi.fn(),
      table = { send, join: vi.fn(), kick: vi.fn(), rules: vi.fn() };
    render(<TarotBidBar t={TA.deal(['me', 'b', 'c', 'd'], null)} me="me" bouts={1} name={s => s} act={table} />);
    fireEvent.click(document.querySelector('[data-v="sans"]')!);
    expect(send).toHaveBeenCalledWith('tarot:bid', { bid: 'sans' });
    cleanup();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    render(<TarotBidBar t={TA.deal(['me', 'b', 'c', 'd'], null)} me="me" bouts={1} name={s => s} act={table} />);
    fireEvent.click(document.querySelector('[data-v="pass"]')!);
    expect(send).toHaveBeenLastCalledWith('tarot:bid', { bid: 'pass' });
  });
});
