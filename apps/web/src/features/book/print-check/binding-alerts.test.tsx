// @vitest-environment happy-dom
// The book's binding lines (F-065b, F-097b): nothing for a book with nothing to say; each line a sentence; the missing
// pages' fix offered by its count and called back, none for the thick book nor where the book is not changed.
import { bookAlerts, createBook } from '@slopesque/book';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BindingAlerts } from './BindingAlerts';

const SOFT = { kind: 'softcover', finish: 'paper' } as const;
const soft = (interiorPages: number) =>
  createBook({ title: 'Le petit journal', author: 'Léa', shape: 'square', interiorPages, binding: SOFT }).book;

describe('BindingAlerts', () => {
  it('shows nothing when the binding asks nothing', () => {
    const { container } = render(<BindingAlerts alerts={bookAlerts(soft(8))} onFill={() => {}} />);
    expect(container.textContent).toBe('');
  });

  it('says the missing pages and adds them on « Ajouter 2 pages »; the thick book has no button', async () => {
    const onFill = vi.fn();
    render(<BindingAlerts alerts={bookAlerts(soft(66))} onFill={onFill} />);
    const list = screen.getByRole('list', { name: 'Reliure' });
    const lines = within(list).getAllByRole('listitem');
    expect(lines.map(l => l.textContent)).toEqual([
      'Un livre non relié est agrafé par feuilles de 4 pages : il manque 2 pages intérieures.Ajouter 2 pages',
      'Plus de 64 pages intérieures : un livre agrafé aussi épais s’imprime mal ; un imprimeur te proposera un dos carré collé.',
    ]);
    await userEvent.click(within(list).getByRole('button', { name: 'Ajouter 2 pages' }));
    expect(onFill).toHaveBeenCalledOnce();
    expect(within(lines[1]!).queryByRole('button')).toBeNull();
  });

  it('only says the line where the book is not changed', () => {
    render(<BindingAlerts alerts={bookAlerts(soft(6))} onFill={null} />);
    expect(screen.getByText(/il manque 2 pages intérieures/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
