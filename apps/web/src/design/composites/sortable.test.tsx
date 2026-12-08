// @vitest-environment happy-dom
// Sortable (openspec: add-poll-app, « Réordonner les choix »): the geometry of a drag (where a row drops, where the
// others go), a pointer drag that moves a row (the rows measured, the others shifted, the transforms cleared), ↑ ↓ at
// the keyboard (the focus stays on the moved row's handle, its rank said), Escape cancelling a drag, the handle named.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { SortHandle, moveItem, useSortable } from '..';
import { dropAt, layout, moved } from './Sortable';

describe('the geometry', () => {
  test('where a row would drop: past the centres of the rows it overtakes', () => {
    const tops = [0, 50, 100, 150],
      heights = [40, 40, 40, 40];
    expect(dropAt(0, 20, tops, heights)).toBe(0);
    expect(dropAt(0, 80, tops, heights)).toBe(1); // past the centre of the second (70)
    expect(dropAt(0, 500, tops, heights)).toBe(3);
    expect(dropAt(3, -10, tops, heights)).toBe(0);
  });
  test('the new order, and the tops it gives (rows of different heights, a gap)', () => {
    expect(moved(4, 0, 2)).toEqual([1, 2, 0, 3]);
    expect(moved(4, 3, 1)).toEqual([0, 3, 1, 2]);
    expect(moveItem(['A', 'B', 'C', 'D'], 0, 2)).toEqual(['B', 'C', 'A', 'D']);
    expect(moveItem(['A', 'B', 'C'], 2, 0)).toEqual(['C', 'A', 'B']);
    expect(layout([1, 0, 2], [0, 30, 100], [20, 60, 10], 10)).toEqual([70, 0, 100]);
  });
});

function Demo({ onMoved }: { onMoved?: (to: string[]) => void }) {
  const [items, setItems] = useState(['A', 'B', 'C']);
  const { attach, handleProps, live } = useSortable({
    count: items.length,
    onMove: (from, to) => {
      const out = moveItem(items, from, to);
      setItems(out);
      onMoved?.(out);
    },
    describe: (to, n) => `Choix ${to + 1} sur ${n}`,
  });
  return (
    <>
      <ol ref={attach}>
        {items.map((x, i) => (
          <li key={x} data-row={x}>
            <SortHandle {...handleProps(i)} label={`Déplacer ${x}`} />
            <span>{x}</span>
          </li>
        ))}
      </ol>
      {live}
    </>
  );
}

const order = () => [...document.querySelectorAll('li')].map(l => l.textContent);

describe('the keyboard', () => {
  test('↑ ↓ (Alt too) move the row, the focus stays on its handle, the rank is said', async () => {
    render(<Demo />);
    const handle = (x: string) => screen.getByRole('button', { name: `Déplacer ${x}` });
    handle('C').focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(order()).toEqual(['A', 'C', 'B']);
    expect(document.activeElement).toBe(handle('C'));
    expect(screen.getByRole('status').textContent).toBe('Choix 2 sur 3');
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(order()).toEqual(['C', 'A', 'B']);
    expect(screen.getByRole('status').textContent).toBe('Choix 1 sur 3');
    await userEvent.keyboard('{ArrowUp}'); // already first: nothing
    expect(order()).toEqual(['C', 'A', 'B']);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(order()).toEqual(['A', 'B', 'C']);
    expect(document.activeElement).toBe(handle('C'));
  });
});

describe('the pointer', () => {
  /** The rows as a 40 px high column, 10 px apart. */
  const column = () =>
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const k = [...document.querySelectorAll('li')].indexOf(this as HTMLLIElement);
      const top = k < 0 ? 0 : k * 50;
      return { top, bottom: top + 40, height: 40, left: 0, right: 100, width: 100, x: 0, y: top } as DOMRect;
    });
  const drag = (handle: HTMLElement, dy: number, up = true) => {
    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: 'mouse', button: 0, clientY: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: dy });
    if (up) fireEvent.pointerUp(handle, { pointerId: 1, clientY: dy });
  };

  test('the row follows the pointer, the others slide aside, letting go moves it', () => {
    const rects = column();
    const onMoved = vi.fn();
    render(<Demo onMoved={onMoved} />);
    const rows = [...document.querySelectorAll('li')];
    drag(screen.getByRole('button', { name: 'Déplacer A' }), 60, false);
    expect(rows[0]!.style.transform).toBe('translateY(60px)');
    expect(rows[0]!.classList.contains('sort-held')).toBe(true);
    expect(rows[1]!.style.transform).toBe('translateY(-50px)'); // B takes A's place
    expect(rows[2]!.style.transform).toBe('translateY(0px)'); // C stays: A is not past its centre (95)
    fireEvent.pointerUp(screen.getByRole('button', { name: 'Déplacer A' }), { pointerId: 1, clientY: 60 });
    expect(onMoved).toHaveBeenCalledWith(['B', 'A', 'C']);
    expect(order()).toEqual(['B', 'A', 'C']);
    expect(document.querySelector('.sort-held, .sort-aside')).toBeNull();
    expect(document.querySelector<HTMLElement>('li')!.style.transform).toBe('');
    rects.mockRestore();
  });

  test('a click on the handle (under 4 px) moves nothing; Escape cancels a drag', () => {
    const rects = column();
    const onMoved = vi.fn();
    render(<Demo onMoved={onMoved} />);
    const handle = screen.getByRole('button', { name: 'Déplacer B' });
    drag(handle, 2);
    expect(onMoved).not.toHaveBeenCalled();
    drag(handle, 70, false);
    expect(document.querySelector('.sort-held')).not.toBeNull();
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(document.querySelector('.sort-held')).toBeNull();
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 70 });
    expect(onMoved).not.toHaveBeenCalled();
    rects.mockRestore();
  });
});

test('the handle is a named button', () => {
  render(<Demo />);
  expect(screen.getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual([
    'Déplacer A',
    'Déplacer B',
    'Déplacer C',
  ]);
});
