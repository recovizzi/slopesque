// @vitest-environment happy-dom
// The cover's properties: the spine auto (« Titre et auteur ») or mine (its text, its colour, back to the
// cover's), its line « 7 mm pour 4 pages · couleur du fond », the alert of a thin spine; the endpapers auto, a colour
// (from the auto one), an image chosen through the file chooser and kept by the studio. A book not bound (F-062b): no
// « Tranche », its endpapers the inside of its soft cover. A perfect bound book: its « Dos » from its pages,
// plain under 5 mm and the note says why, its text from 5 mm; its inside an endpaper as a stapled book's.
import { lighten, type Book } from '@slopesque/book';
import { perfectBook, stapledBook, squareBook } from '@slopesque/book/fixtures';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CoverProps, type CoverPropsProps } from './CoverProps';

const BLUE = '#2a6fdbff';
const ID = 'e'.repeat(64);
const SOFT_HELP = 'Imprimées au dos de la feuille de couverture, bord à bord';

function Host(o: Partial<CoverPropsProps> & { start?: Book; onPatch?: CoverPropsProps['onChange'] }) {
  const [book, setBook] = useState(o.start ?? squareBook().book);
  return (
    <CoverProps
      book={book}
      coverBackground={BLUE}
      onChange={patch => {
        o.onPatch?.(patch);
        setBook(b => ({ ...b, ...patch }));
      }}
      putImage={o.putImage ?? (() => Promise.resolve(ID))}
      assetUrl={o.assetUrl ?? (id => `blob:${id.slice(0, 4)}`)}
    />
  );
}

const pressed = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .find(b => b.getAttribute('aria-pressed') === 'true')?.textContent;

describe('« Tranche »', () => {
  it('is the title and the author, in the cover’s colour, its width said', () => {
    render(<Host />);
    expect(pressed('Tranche')).toBe('Titre et auteur');
    expect(document.querySelector('.mph-spine-strip')?.textContent).toBe('Pipo le petit nuage · gente personne');
    expect(screen.getByText('7 mm pour 4 pages · couleur du fond')).toBeTruthy();
  });

  it('« À moi »: its text, its colour, then back to the cover’s colour', async () => {
    const onPatch = vi.fn();
    render(<Host onPatch={onPatch} />);
    await userEvent.click(screen.getByRole('button', { name: 'À moi' }));
    expect(onPatch).toHaveBeenLastCalledWith({
      spine: { mode: 'custom', text: 'Pipo le petit nuage · gente personne', color: null },
    });
    const field = screen.getByRole('textbox', { name: 'Texte de la tranche' });
    await userEvent.clear(field);
    await userEvent.type(field, 'Pipo');
    expect(document.querySelector('.mph-spine-strip')?.textContent).toBe('Pipo');
    const hex = screen.getByRole('textbox', { name: /Code hexa/ });
    fireEvent.change(hex, { target: { value: 'ffe9a8' } });
    await waitFor(() => expect(screen.getByText('7 mm pour 4 pages · couleur choisie')).toBeTruthy());
    expect(onPatch).toHaveBeenLastCalledWith({ spine: { mode: 'custom', text: 'Pipo', color: '#ffe9a8' } });
    await userEvent.click(screen.getByRole('button', { name: 'Reprendre la couleur du fond' }));
    expect(onPatch).toHaveBeenLastCalledWith({ spine: { mode: 'custom', text: 'Pipo', color: null } });
    await userEvent.click(screen.getByRole('button', { name: 'Titre et auteur' }));
    expect(onPatch).toHaveBeenLastCalledWith({ spine: { mode: 'auto' } });
  });

  it('is drawn in the book’s font, like the printed spine', () => {
    const b = squareBook().book;
    const own = { ...b, defaults: { ...b.defaults, fontFamily: { kind: 'book' as const, family: 'Ma "Police"' } } };
    render(<Host start={own} />);
    const spine = document.querySelector<HTMLElement>('.mph-spine');
    expect(spine?.style.getPropertyValue('--mph-spine-font')).toContain('Ma Police');
  });

  it('says a spine too thin for its title', () => {
    const b = squareBook().book;
    render(<Host start={{ ...b, cover: { ...b.cover, boardMm: 1 } }} />);
    expect(screen.getByText('Tranche de 4 mm : trop fine pour un titre bien lisible.')).toBeTruthy();
  });
});

describe('« Gardes »', () => {
  it('auto, then a colour starting from the auto one', async () => {
    const onPatch = vi.fn();
    render(<Host onPatch={onPatch} />);
    expect(pressed('Gardes')).toBe('Auto');
    expect(screen.getByText(/Auto : le fond de la couverture, éclairci/)).toBeTruthy();
    expect(screen.queryByText(SOFT_HELP)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Couleur' }));
    expect(onPatch).toHaveBeenLastCalledWith({ endpapers: { mode: 'color', color: lighten('#2a6fdb', 0.6) } });
    expect(screen.getByRole('group', { name: 'Couleur des gardes' })).toBeTruthy();
  });

  it('an image chosen in the file chooser, kept by the studio, shown', async () => {
    const onPatch = vi.fn();
    const putImage = vi.fn(() => Promise.resolve(ID));
    render(<Host onPatch={onPatch} putImage={putImage} />);
    await userEvent.click(screen.getByRole('button', { name: 'Image' }));
    expect(pressed('Gardes')).toBe('Image');
    const input = document.querySelector('.mph-cover-props input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input');
    const file = new File(['x'], 'motif.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(onPatch).toHaveBeenLastCalledWith({ endpapers: { mode: 'image', assetId: ID } }));
    expect(putImage).toHaveBeenCalledWith(file);
    expect(screen.getByRole('img', { name: 'Image des gardes' }).getAttribute('src')).toBe('blob:eeee');
    expect(screen.getByRole('button', { name: 'Changer d’image…' })).toBeTruthy();
  });

  it('a cancelled file chooser gives the segment back to what the book is', async () => {
    render(<Host />);
    await userEvent.click(screen.getByRole('button', { name: 'Image' }));
    expect(pressed('Gardes')).toBe('Image');
    const input = document.querySelector('.mph-cover-props input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input');
    fireEvent(input, new Event('cancel'));
    await waitFor(() => expect(pressed('Gardes')).toBe('Auto'));
    expect(screen.queryByRole('button', { name: 'Choisir une image…' })).toBeNull();
  });

  it('an image refused leaves the endpapers as they were', async () => {
    const onPatch = vi.fn();
    render(<Host onPatch={onPatch} putImage={() => Promise.resolve(null)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Image' }));
    const input = document.querySelector('.mph-cover-props input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input');
    fireEvent.change(input, { target: { files: [new File(['x'], 'm.png', { type: 'image/png' })] } });
    await waitFor(() => expect(pressed('Gardes')).toBe('Auto'));
    expect(onPatch).not.toHaveBeenCalled();
  });
});

describe('a book not bound', () => {
  it('has no « Tranche » — no width, no alert — and calls its endpapers « Gardes », printed on the back of the cover sheet', async () => {
    const onPatch = vi.fn();
    const b = stapledBook().book;
    render(<Host start={{ ...b, cover: { ...b.cover, boardMm: 1 } }} onPatch={onPatch} />);
    expect(screen.queryByText('Tranche')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Tranche' })).toBeNull();
    expect(screen.queryByText(/mm pour 4 pages/)).toBeNull();
    expect(screen.queryByText(/trop fine/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Gardes' })).toBeTruthy();
    expect(screen.getByText(SOFT_HELP)).toBeTruthy();
    expect(pressed('Gardes')).toBe('Auto');
    await userEvent.click(screen.getByRole('button', { name: 'Couleur' }));
    expect(onPatch).toHaveBeenLastCalledWith({ endpapers: { mode: 'color', color: lighten('#2a6fdb', 0.6) } });
    expect(screen.getByRole('group', { name: 'Couleur des gardes' })).toBeTruthy();
  });
});

describe('a perfect bound book', () => {
  it('has its « Dos »: plain under 5 mm, the note says why; as thick as it will be', () => {
    render(<Host start={perfectBook(40).book} />);
    expect(screen.getByRole('heading', { name: 'Dos' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Tranche' })).toBeNull();
    expect(screen.getByText(/3 mm pour 40 pages/)).toBeTruthy();
    expect(
      screen.getByText('Dos trop fin pour du texte : 3 mm, il faut au moins 5 mm (≈ 74 pages).').closest('.note'),
    ).toBeTruthy();
    const strip = document.querySelector<HTMLElement>('.mph-spine-strip');
    expect(strip?.textContent).toBe('');
    expect(document.querySelector<HTMLElement>('.mph-spine')?.style.getPropertyValue('--mph-spine-w')).toBe('3mm');
    expect(screen.getByRole('heading', { name: 'Gardes' })).toBeTruthy();
    expect(screen.getByText(SOFT_HELP)).toBeTruthy();
  });
  it('writes its title from 5 mm, nothing to say', () => {
    render(<Host start={perfectBook(80).book} />);
    expect(document.querySelector('.mph-spine-strip')?.textContent).toBe('Le grand recueil · gente personne');
    expect(screen.getByText(/5,4 mm pour 80 pages/)).toBeTruthy();
    expect(screen.queryByText(/Dos trop fin/)).toBeNull();
  });
});
