// @vitest-environment happy-dom
// The binding in « Nouveau livre » (F-040b, R2B-02, R2B-04): « Relié » by default; « Non relié (agrafé) » and « Dos
// carré collé » show their cover's finish (« Impression » by default), their preview without a board; the interior
// pages by 2 whatever the binding (printing's × 4 is said on the way to the printer only); the book made with its
// binding, its covers a page's size. The finish last chosen comes back when made soft again, and stays from one soft
// binding to the other.
import { pageSurfacePx, type Binding } from '@slopesque/book';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BindingChoice, bindingLabel } from './BindingChoice';
import { NewBook, PAGES_HELP } from './NewBook';

const pressed = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .filter(b => b.getAttribute('aria-pressed') === 'true')
    .map(b => b.querySelector('b')?.textContent ?? b.textContent);

describe('« Nouveau livre »: the binding', () => {
  it('is « Relié » by default: no finish, pages by 2, a board for a preview', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    expect(pressed('Reliure')).toEqual(['Relié']);
    expect(screen.queryByRole('group', { name: 'Finition de la couverture' })).toBeNull();
    expect(screen.getByText(PAGES_HELP)).toBeTruthy();
    expect(document.querySelector('.mph-new-sheet.is-soft')).toBeNull();
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Pipo{Enter}');
    expect(onCreate.mock.calls[0]?.[0].book.binding).toEqual({ kind: 'hardcover' });
  });

  it('« Non relié (agrafé) »: its finish, a soft sheet, its pages by 2 as any book’s; the book made with them', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    const pages = screen.getByRole('spinbutton', { name: 'Pages intérieures' });
    await userEvent.clear(pages);
    await userEvent.type(pages, '14{Enter}');
    await userEvent.click(screen.getByRole('button', { name: /^Non relié \(agrafé\)/ }));
    expect(pressed('Reliure')).toEqual(['Non relié (agrafé)']);
    expect(pages).toHaveProperty('value', '14'); // no grid of 4 while making the book
    expect(screen.getByText(PAGES_HELP)).toBeTruthy();
    expect(screen.queryByText(/par 4|feuilles de 4/i)).toBeNull();
    expect(pressed('Finition de la couverture')).toEqual(['Impression']);
    expect(document.querySelector('.mph-new-sheet.is-soft')).not.toBeNull();
    expect(document.querySelector('.mph-new-line')?.textContent).toMatch(/14 pages \+ couverture souple$/);
    await userEvent.click(screen.getByRole('button', { name: 'Augmenter' }));
    expect(pages).toHaveProperty('value', '16');
    await userEvent.click(screen.getByRole('button', { name: 'Papier' }));
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Le journal{Enter}');
    const made = onCreate.mock.calls[0]?.[0];
    expect(made.book.binding).toEqual({ kind: 'softcover', finish: 'paper' });
    expect(made.pages).toHaveLength(18);
    const size = pageSurfacePx(made.book.format, made.book, 'interior');
    expect([made.pages[0].draw.canvas.width, made.pages[0].draw.canvas.height]).toEqual([size.w, size.h]);
  });

  it('« Dos carré collé »: its finish, a soft sheet; the book made perfect bound', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /^Dos carré collé/ }));
    expect(pressed('Reliure')).toEqual(['Dos carré collé']);
    expect(pressed('Finition de la couverture')).toEqual(['Impression']);
    expect(document.querySelector('.mph-new-sheet.is-soft')).not.toBeNull();
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Le recueil{Enter}');
    expect(onCreate.mock.calls[0]?.[0].book.binding).toEqual({ kind: 'perfectbound', finish: 'print' });
  });
});

function Host({ start, onChange }: { start: Binding; onChange(b: Binding): void }) {
  const [b, setB] = useState(start);
  return (
    <BindingChoice
      value={b}
      onChange={next => {
        onChange(next);
        setB(next);
      }}
    />
  );
}

describe('the binding’s choice', () => {
  it('gives the finish last chosen back, keeps it between the soft ones, and nothing for a choice already made', async () => {
    const onChange = vi.fn();
    render(<Host start={{ kind: 'softcover', finish: 'paper' }} onChange={onChange} />);
    expect(within(screen.getByRole('group', { name: 'Reliure' })).getAllByRole('button')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: /^Non relié/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Papier' }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /^Dos carré collé/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'perfectbound', finish: 'paper' });
    await userEvent.click(screen.getByRole('button', { name: 'Impression' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'perfectbound', finish: 'print' });
    await userEvent.click(screen.getByRole('button', { name: /^Relié/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'hardcover' });
    await userEvent.click(screen.getByRole('button', { name: /^Non relié/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'softcover', finish: 'print' });
  });

  it('says a binding in a few words', () => {
    expect(bindingLabel({ kind: 'hardcover' })).toBe('Relié');
    expect(bindingLabel({ kind: 'softcover', finish: 'print' })).toBe('Non relié (agrafé), couverture Impression');
    expect(bindingLabel({ kind: 'perfectbound', finish: 'paper' })).toBe('Dos carré collé, couverture Papier');
  });
});
