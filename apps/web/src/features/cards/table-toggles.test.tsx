// @vitest-environment happy-dom
// The card table's toggles (openspec ui-library, « Accessibilité des composants »): real buttons with aria-pressed and
// a French name, chosen by a click, out of reach when disabled; a chip, a stack, a card per trump (« sans atout » with
// its corners empty, « tout atout » with a suit in each). La Coinche's bidding bar on them (CoincheBid.tsx): the
// markup the e2e reads (data-action, data-v, aria-pressed) and « Annoncer 100 ♥ ».
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Coinche as CO } from '@slopesque/engines';
import { ChipFace } from './Chip';
import { ChipStackToggle, ChipToggle, TrumpFace, TrumpToggle } from './TableToggles';
import { BidForm } from './coinche/CoincheBid';
import { trumpLabel, valueLabel, valueTone } from './coinche/model';

afterEach(cleanup);

describe('a chip', () => {
  test("the Hold'em's chip: the same drawing as before it moved to the table", () =>
    expect(html(<ChipFace tone="rouge" label="25" />)).toBe(
      '<svg class="chip-svg chip-rouge" viewBox="0 0 24 24" aria-hidden="true">' +
        '<circle class="chip-body" cx="12" cy="12" r="11.3" stroke-width=".7"></circle>' +
        '<circle class="chip-marks" cx="12" cy="12" r="9.6" stroke-width="2.6" stroke-dasharray="3.2 4.34"></circle>' +
        '<circle class="chip-core" cx="12" cy="12" r="6.4" stroke-width=".8"></circle>' +
        '<text x="12" y="14.4" text-anchor="middle" class="chip-v">25</text></svg>',
    ));
  test('a toggle: a button, pressed or not, named, its value on a big chip', () => {
    const onClick = vi.fn();
    render(<ChipToggle tone="blanc" value="100" label="100 points" pressed={false} onClick={onClick} />);
    const b = screen.getByRole('button', { name: '100 points' });
    expect(b.getAttribute('type')).toBe('button');
    expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(b.className).toBe('table-toggle toggle-chip');
    expect(b.querySelector('svg.chip-svg.chip-blanc.big text')?.textContent).toBe('100');
    expect(b.querySelector('.table-toggle-mark')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
  test('disabled: not clicked', () => {
    const onClick = vi.fn();
    render(<ChipToggle tone="blanc" value="80" label="80 points" pressed={false} disabled onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: '80 points' }));
    expect(onClick).not.toHaveBeenCalled();
  });
  test('a stack with its word, pressed', () => {
    render(<ChipStackToggle word="Capot" label="Capot" pressed onClick={vi.fn()} />);
    const b = screen.getByRole('button', { name: 'Capot', pressed: true });
    expect(b.querySelector('.chip-stack.chip-jaune')?.querySelectorAll('.band-body')).toHaveLength(5);
    expect(b.querySelector('.toggle-stack-word')?.textContent).toBe('Capot');
  });
});

describe('a trump as a card', () => {
  const corners = (t: Parameters<typeof TrumpFace>[0]['trump']) =>
    [...html(<TrumpFace trump={t} />).matchAll(/class="toggle-trump-corner"[^>]*>([^<]+)</g)].map(m => m[1]);
  test('a suit: in two corners and in the middle, red or black', () => {
    expect(corners('H')).toEqual(['♥️', '♥️']);
    expect(html(<TrumpFace trump="H" />)).toContain('class="card-svg toggle-trump-face red"');
    expect(html(<TrumpFace trump="S" />)).toMatch(/class="cc"[^>]*>♠️</);
  });
  test('« sans atout »: its four corners empty; « tout atout »: a suit in each corner', () => {
    expect(corners('SA')).toEqual([]);
    expect(html(<TrumpFace trump="SA" />)).toMatch(/class="toggle-trump-word"[^>]*>SA</);
    expect(corners('TA')).toEqual(['♠️', '♥️', '♦️', '♣️']);
    expect(html(<TrumpFace trump="TA" />)).toMatch(/class="toggle-trump-word"[^>]*>TA</);
  });
  test('a toggle named in French', () => {
    render(<TrumpToggle trump="TA" label="Tout atout" pressed onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Tout atout', pressed: true }).className).toBe(
      'table-toggle toggle-trump',
    );
  });
});

describe('La Coinche: the bidding bar', () => {
  test('a value and a trump, named for a screen reader', () => {
    expect([100, CO.CAPOT].map(valueLabel)).toEqual(['100 points', 'Capot']);
    expect(CO.TRUMPS.map(trumpLabel)).toEqual([
      'Atout pique',
      'Atout cœur',
      'Atout carreau',
      'Atout trèfle',
      'Sans atout',
      'Tout atout',
    ]);
  });
  test('a colour for two values, darker as they rise; the capot in gold', () =>
    expect(CO.VALUES.map(valueTone)).toEqual([
      'blanc',
      'blanc',
      'rouge',
      'rouge',
      'bleu',
      'bleu',
      'noir',
      'noir',
      'violet',
      'jaune',
    ]));
  const props = { onChoose: vi.fn(), onSay: vi.fn(), onBid: vi.fn() };
  test('the values above the last bid, the trumps, what the e2e reads', () => {
    render(<BidForm {...props} open={CO.VALUES.filter(v => v > 110)} bid={{ value: 120, suit: 'H' }} coinche />);
    const values = [...document.querySelectorAll<HTMLButtonElement>('[data-action="co-value"]')];
    expect(values.map(b => [b.dataset.v, b.getAttribute('aria-label'), b.disabled])).toEqual([
      ['80', '80 points', true],
      ['90', '90 points', true],
      ['100', '100 points', true],
      ['110', '110 points', true],
      ['120', '120 points', false],
      ['130', '130 points', false],
      ['140', '140 points', false],
      ['150', '150 points', false],
      ['160', '160 points', false],
      ['250', 'Capot', false],
    ]);
    const suits = [...document.querySelectorAll<HTMLButtonElement>('[data-action="co-suit"]')];
    expect(suits.map(b => [b.dataset.v, b.getAttribute('aria-label'), b.getAttribute('aria-pressed')])).toEqual([
      ['S', 'Atout pique', 'false'],
      ['H', 'Atout cœur', 'true'],
      ['D', 'Atout carreau', 'false'],
      ['C', 'Atout trèfle', 'false'],
      ['SA', 'Sans atout', 'false'],
      ['TA', 'Tout atout', 'false'],
    ]);
    expect(screen.getByRole('button', { name: '120 points' }).getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-action="co-bid"]')?.textContent).toBe('Annoncer 120 ♥');
    expect(document.querySelector('[data-action="co-coinche"]')).not.toBeNull();
  });
  test('a chip, a card, then the bid', () => {
    const onChoose = vi.fn(),
      onBid = vi.fn();
    const { rerender } = render(
      <BidForm {...props} onChoose={onChoose} onBid={onBid} open={CO.VALUES} bid={{ value: null, suit: null }} />,
    );
    expect(document.querySelector<HTMLButtonElement>('[data-action="co-bid"]')?.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Capot' }));
    expect(onChoose).toHaveBeenLastCalledWith({ value: CO.CAPOT, suit: null });
    fireEvent.click(screen.getByRole('button', { name: 'Sans atout' }));
    expect(onChoose).toHaveBeenLastCalledWith({ value: null, suit: 'SA' });
    rerender(<BidForm {...props} onChoose={onChoose} onBid={onBid} open={CO.VALUES} bid={{ value: 90, suit: 'SA' }} />);
    fireEvent.click(screen.getByRole('button', { name: /^Annoncer 90/ }));
    expect(onBid).toHaveBeenCalledWith(90, 'SA');
  });
  test('disabled (not my turn): nothing clickable', () => {
    render(<BidForm {...props} open={CO.VALUES} bid={{ value: null, suit: null }} disabled />);
    expect([...document.querySelectorAll('button')].every(b => b.disabled)).toBe(true);
  });
});
