// @vitest-environment happy-dom
// Toolbar: a named bar of buttons, horizontal or vertical, its arrows.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { IconButton, Toolbar } from '..';

describe('Toolbar', () => {
  test('a named toolbar; ← → (Home, End) go from one button to the next', async () => {
    render(
      <Toolbar label="Zoom" tone="glass">
        <IconButton icon="zoomOut" label="Dézoomer" />
        <IconButton icon="zoomIn" label="Zoomer" />
        <IconButton icon="fit" label="Recentrer" />
      </Toolbar>,
    );
    const bar = screen.getByRole('toolbar', { name: 'Zoom' });
    expect(bar.className).toBe('toolbar glass');
    screen.getByRole('button', { name: 'Dézoomer' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zoomer' }));
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Recentrer' }));
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dézoomer' }));
  });
});

describe('Toolbar, vertical', () => {
  test('a column: aria-orientation, ↑ ↓ (not ← →) go from one button to the next', async () => {
    render(
      <Toolbar label="Rotation" orientation="vertical">
        <IconButton icon="rotateLeft" label="Tourner à gauche" />
        <IconButton icon="rotateRight" label="Tourner à droite" />
        <IconButton icon="reset" label="Remettre droit" />
      </Toolbar>,
    );
    const bar = screen.getByRole('toolbar', { name: 'Rotation' });
    expect(bar.getAttribute('aria-orientation')).toBe('vertical');
    expect(bar.className).toBe('toolbar vertical');
    screen.getByRole('button', { name: 'Tourner à gauche' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tourner à gauche' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tourner à droite' }));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remettre droit' }));
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tourner à gauche' }));
  });
});

describe('Toolbar, a column that wraps', () => {
  test('held to its owner’s height (`wrap`), its arrows the same; a key a menu in it took is left alone', async () => {
    render(
      <Toolbar label="Mise en forme" orientation="vertical" wrap>
        <IconButton icon="bold" label="Gras" size="sm" />
        <IconButton icon="italic" label="Italique" size="sm" />
        <div onKeyDown={e => e.preventDefault()}>
          <IconButton icon="underline" label="Souligné" size="sm" />
        </div>
      </Toolbar>,
    );
    expect(screen.getByRole('toolbar', { name: 'Mise en forme' }).className).toBe('toolbar vertical wrap');
    screen.getByRole('button', { name: 'Gras' }).focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Souligné' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Souligné' }));
  });
});
