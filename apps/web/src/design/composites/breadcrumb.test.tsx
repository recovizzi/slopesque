// @vitest-environment happy-dom
// Breadcrumb (openspec add-draw-motion, « Fil d'Ariane »): the trail whole (the first link preceded by « ‹ », the last
// level not a link, `aria-current`), a click calling back with the rank, the main action after it, and compact: « ‹ »,
// the current level, the dots of the levels (the open ones filled), the full trail in the name.
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Breadcrumb, Button } from '..';

afterEach(cleanup);

const TRAIL = ['Projet', 'Personnage', 'Bouche'];

describe('Breadcrumb', () => {
  test('whole: a link per level but the last, the last being where we are', () => {
    render(<Breadcrumb label="Niveaux" items={TRAIL} onSelect={() => {}} />);
    const nav = screen.getByRole('navigation', { name: 'Niveaux' });
    expect(nav.classList).toContain('glass');
    expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Projet', 'Personnage']);
    expect(nav.querySelector('li:first-child .breadcrumb-link svg')).toBeTruthy(); // the « ‹ » before the first link
    const here = screen.getByText('Bouche');
    expect(here.getAttribute('aria-current')).toBe('location');
    expect(here.closest('button')).toBeNull();
  });

  test('a click on a link calls back with its rank: « Projet », rank 0', () => {
    const onSelect = vi.fn();
    render(<Breadcrumb label="Niveaux" items={TRAIL} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Projet/ }));
    expect(onSelect).toHaveBeenLastCalledWith(0);
    fireEvent.click(screen.getByRole('button', { name: 'Personnage' }));
    expect(onSelect).toHaveBeenLastCalledWith(1);
  });

  test('a single level: nothing to go up to; the main action comes after the trail', () => {
    render(
      <Breadcrumb
        label="Niveaux"
        items={['Projet']}
        onSelect={() => {}}
        action={<Button size="xs">Appliquer</Button>}
      />,
    );
    expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Appliquer']);
    const nav = screen.getByRole('navigation');
    expect(nav.lastElementChild?.textContent).toBe('Appliquer');
  });

  test('compact: « ‹ » and the current level only, the dots, the trail kept for screen readers', () => {
    const onSelect = vi.fn();
    render(<Breadcrumb label="Niveaux" items={TRAIL.slice(0, 2)} levels={3} compact onSelect={onSelect} />);
    const nav = screen.getByRole('navigation', { name: 'Niveaux : Projet › Personnage' });
    expect(nav.classList).toContain('is-compact');
    expect(screen.queryByText('Projet')).toBeNull();
    expect(screen.getByText('Personnage').getAttribute('aria-current')).toBe('location');
    const dots = [...nav.querySelectorAll('.breadcrumb-dot')];
    expect(dots.map(d => d.classList.contains('is-open'))).toEqual([true, true, false]); // ●●○
    fireEvent.click(screen.getByRole('button', { name: 'Remonter à Projet' }));
    expect(onSelect).toHaveBeenLastCalledWith(0); // up one level
  });

  test('compact at three levels goes up to the middle one', () => {
    const onSelect = vi.fn();
    render(<Breadcrumb label="Niveaux" items={TRAIL} compact onSelect={onSelect} />);
    expect(document.querySelectorAll('.breadcrumb-dot.is-open')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Remonter à Personnage' }));
    expect(onSelect).toHaveBeenLastCalledWith(1);
  });

  test('its stylesheet reads the glass’s ink, no colour of its own', () => {
    const css = readFileSync('src/design/composites/breadcrumb.css', 'utf8');
    expect(css).toContain('var(--glass-ink)');
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
});
