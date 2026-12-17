// @vitest-environment happy-dom
// The book's binding lines (F-065b, F-097b, R2B-02): nothing for a book with nothing to say; each line a sentence; the
// missing pages' fix offered by its count and called back; the thick stapled book's fix « Passer en dos carré collé »,
// the thin perfect bound book's « Passer en non relié (agrafé) »; no button where the book is not changed.
import { bookAlerts, createBook } from '@slopesque/book';
import { perfectBook } from '@slopesque/book/fixtures';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BindingAlerts } from './BindingAlerts';

const SOFT = { kind: 'softcover', finish: 'paper' } as const;
const soft = (interiorPages: number) =>
  createBook({ title: 'Le petit journal', author: 'Léa', shape: 'square', interiorPages, binding: SOFT }).book;

describe('BindingAlerts', () => {
  it('shows nothing when the binding asks nothing', () => {
    const { container } = render(
      <BindingAlerts alerts={bookAlerts(soft(8))} fix={{ fill() {}, rebind() {} }} onCheck={null} />,
    );
    expect(container.textContent).toBe('');
  });

  it('says the missing pages and adds them; the thick book goes perfect bound, in one click each', async () => {
    const fix = { fill: vi.fn(), rebind: vi.fn() };
    render(<BindingAlerts alerts={bookAlerts(soft(66))} fix={fix} onCheck={null} />);
    const list = screen.getByRole('list', { name: 'Reliure' });
    const lines = within(list).getAllByRole('listitem');
    expect(lines.map(l => l.textContent)).toEqual([
      'Pour l’imprimer, un livre agrafé se plie par feuilles de 4 pages : il manque 2 pages intérieures (sinon, l’imprimeur ajoute des pages blanches).Ajouter 2 pages',
      'Plus de 64 pages intérieures : un livre agrafé aussi épais s’imprime mal ; choisis plutôt « Dos carré collé ».Passer en dos carré collé',
    ]);
    await userEvent.click(within(list).getByRole('button', { name: 'Ajouter 2 pages' }));
    expect(fix.fill).toHaveBeenCalledOnce();
    await userEvent.click(within(list).getByRole('button', { name: 'Passer en dos carré collé' }));
    expect(fix.rebind).toHaveBeenCalledWith({ kind: 'perfectbound', finish: 'paper' });
  });

  it('says a perfect bound book too thin to glue, its fix stapled', async () => {
    const fix = { fill: vi.fn(), rebind: vi.fn() };
    render(<BindingAlerts alerts={bookAlerts(perfectBook(12).book)} fix={fix} onCheck={null} />);
    expect(screen.getByText(/Moins de 32 pages intérieures/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Passer en non relié (agrafé)' }));
    expect(fix.rebind).toHaveBeenCalledWith({ kind: 'softcover', finish: 'paper' });
  });

  it('checks a line, and gives it back: « Contrôler », then « Contrôlé », tinted', async () => {
    const onCheck = vi.fn();
    const thin = perfectBook(24).book;
    const { rerender } = render(<BindingAlerts alerts={bookAlerts(thin)} fix={null} onCheck={onCheck} />);
    await userEvent.click(screen.getByRole('button', { name: 'Contrôler' }));
    expect(onCheck).toHaveBeenCalledWith(expect.objectContaining({ key: 'thin:24' }));
    rerender(<BindingAlerts alerts={bookAlerts({ ...thin, checked: ['thin:24'] })} fix={null} onCheck={onCheck} />);
    const done = screen.getByRole('button', { name: 'Contrôlé' });
    expect(done.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('listitem').classList.contains('is-checked')).toBe(true);
  });

  it('only says the line where the book is not changed', () => {
    render(<BindingAlerts alerts={bookAlerts(soft(66))} fix={null} onCheck={null} />);
    expect(screen.getByText(/il manque 2 pages intérieures/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
