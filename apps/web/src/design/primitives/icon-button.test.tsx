// @vitest-environment happy-dom
// IconButton: its markup, a toggle, its count, blocked with a reason, its variants.
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup, renderToStaticMarkup as html } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Button, IconButton, Toolbar } from '..';

test('small, with its title and label', () => {
  expect(html(<IconButton icon="close" label="Fermer" size="sm" />)).toMatch(
    /^<button class="icon-btn sm" type="button" title="Fermer" aria-label="Fermer"><svg /,
  );
});

test('IconButton: « label · reason » as its tip, aria-disabled, the click ignored', async () => {
  const onClick = vi.fn();
  render(<IconButton icon="table" label="Tableau" tip blocked="dans un tableau" onClick={onClick} />);
  const b = screen.getByRole('button', { name: 'Tableau' });
  expect(b.getAttribute('data-tip')).toBe('Tableau · dans un tableau');
  expect(b.getAttribute('aria-disabled')).toBe('true');
  await userEvent.click(b);
  expect(onClick).not.toHaveBeenCalled();
});

test('IconButton: not blocked, its label as its title; a title given wins', () => {
  render(
    <>
      <IconButton icon="table" label="Tableau" />
      <IconButton icon="send" label="Partager" blocked="Pas d’adresse" title="Partager l’adresse" />
    </>,
  );
  expect(screen.getByRole('button', { name: 'Tableau' }).getAttribute('title')).toBe('Tableau');
  expect(screen.getByRole('button', { name: 'Partager' }).getAttribute('title')).toBe('Partager l’adresse');
});

test('aria-pressed only when given', () => {
  expect(renderToStaticMarkup(<IconButton icon="bold" label="Gras" pressed />)).toContain('aria-pressed="true"');
  expect(renderToStaticMarkup(<IconButton icon="bold" label="Gras" pressed={false} />)).toContain(
    'aria-pressed="false"',
  );
  expect(renderToStaticMarkup(<IconButton icon="bold" label="Gras" />)).not.toContain('aria-pressed');
});

describe('one control height', () => {
  test('IconButton lg, Toolbar lg, Button tone="glass" (a ghost on the glass surface)', () => {
    expect(
      renderToStaticMarkup(<IconButton icon="info" label="Aide" size="lg" shape="round" tone="glass" />),
    ).toContain('class="icon-btn lg round glass"');
    expect(
      renderToStaticMarkup(
        <Toolbar label="Historique" tone="glass" size="lg">
          <IconButton icon="undo" label="Annuler" />
        </Toolbar>,
      ),
    ).toContain('class="toolbar glass lg"');
    expect(renderToStaticMarkup(<Button tone="glass">Enregistrer</Button>)).toContain('class="btn on-glass"');
    expect(
      renderToStaticMarkup(
        <Button tone="glass" variant="ghost">
          Calques
        </Button>,
      ),
    ).toContain('class="btn ghost on-glass glass"');
    expect(renderToStaticMarkup(<Button>OK</Button>)).toContain('class="btn"');
  });
});

describe('IconButton variants', () => {
  test('round, glass, its label in the library tooltip (no title)', () => {
    const html = renderToStaticMarkup(<IconButton icon="copy" label="Copier l'image" shape="round" tone="glass" tip />);
    expect(html).toContain('class="icon-btn round glass"');
    expect(html).toContain('data-tip="Copier l&#x27;image"');
    expect(html).not.toContain('title=');
  });
  test('by default: square, plain, the browser title', () => {
    const html = renderToStaticMarkup(<IconButton icon="close" label="Fermer" />);
    expect(html).toContain('class="icon-btn"');
    expect(html).toContain('title="Fermer"');
    expect(html).not.toContain('data-tip');
  });
});
