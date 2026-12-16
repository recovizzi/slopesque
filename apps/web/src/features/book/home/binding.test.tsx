// @vitest-environment happy-dom
// The binding in « Nouveau livre » (F-040b): « Relié » by default; « Non relié » shows its cover's finish
// (« Impression » by default), its preview without a board, its interior pages by 4 with their help; the book made
// with its binding, its covers a page's size. The finish last chosen comes back when made soft again.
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
    expect(screen.getByText(PAGES_HELP.hardcover)).toBeTruthy();
    expect(document.querySelector('.mph-new-sheet.is-soft')).toBeNull();
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Pipo{Enter}');
    expect(onCreate.mock.calls[0]?.[0].book.binding).toEqual({ kind: 'hardcover' });
  });

  it('« Non relié »: its finish, pages by 4 from 4, a soft sheet; the book made with them', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    const pages = screen.getByRole('spinbutton', { name: 'Pages intérieures' });
    await userEvent.clear(pages);
    await userEvent.type(pages, '14{Enter}');
    await userEvent.click(screen.getByRole('button', { name: /^Non relié/ }));
    expect(pressed('Reliure')).toEqual(['Non relié']);
    expect(pages).toHaveProperty('value', '16'); // onto the grid of 4
    expect(screen.getByText(PAGES_HELP.softcover)).toBeTruthy();
    expect(pressed('Finition de la couverture')).toEqual(['Impression']);
    expect(document.querySelector('.mph-new-sheet.is-soft')).not.toBeNull();
    expect(document.querySelector('.mph-new-line')?.textContent).toMatch(/16 pages \+ couverture souple$/);
    for (const [typed, kept] of [
      ['3', '4'],
      ['13', '12'],
      ['22', '24'],
    ]) {
      await userEvent.clear(pages);
      await userEvent.type(pages, `${typed}{Enter}`);
      expect(pages).toHaveProperty('value', kept);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Augmenter' }));
    expect(pages).toHaveProperty('value', '28');
    await userEvent.click(screen.getByRole('button', { name: 'Papier' }));
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Le journal{Enter}');
    const made = onCreate.mock.calls[0]?.[0];
    expect(made.book.binding).toEqual({ kind: 'softcover', finish: 'paper' });
    expect(made.pages).toHaveLength(30);
    const size = pageSurfacePx(made.book.format, made.book, 'interior');
    expect([made.pages[0].draw.canvas.width, made.pages[0].draw.canvas.height]).toEqual([size.w, size.h]);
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
  it('gives the finish last chosen back, and nothing for a choice already made', async () => {
    const onChange = vi.fn();
    render(<Host start={{ kind: 'softcover', finish: 'paper' }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /^Non relié/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Papier' }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /^Relié/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'hardcover' });
    await userEvent.click(screen.getByRole('button', { name: /^Non relié/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'softcover', finish: 'paper' });
  });

  it('says a binding in a few words', () => {
    expect(bindingLabel({ kind: 'hardcover' })).toBe('Relié');
    expect(bindingLabel({ kind: 'softcover', finish: 'print' })).toBe('Non relié, couverture Impression');
  });
});
