// @vitest-environment happy-dom
// The title slot's urgency (openspec add-draw-app, « Enregistrement »): a save failure and a work kept in memory only
// are marked `data-urgent` — the editor keeps the title visible for them in a narrow panel (where it is hidden), the
// name left out — and nothing else is: « Enregistré » and « Enregistrement… » stay quiet.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ProjectTitle, type ProjectTitleProps } from './ProjectTitle';

afterEach(cleanup);

const title = (o: Partial<ProjectTitleProps> = {}) =>
  render(
    <ProjectTitle
      name="Mon dessin"
      state={{ kind: 'saved' }}
      memory={false}
      onRename={() => {}}
      onRetry={() => {}}
      {...o}
    />,
  ).container.firstElementChild!;

test('saved or saving: not urgent', () => {
  expect(title().hasAttribute('data-urgent')).toBe(false);
  cleanup();
  expect(title({ state: { kind: 'saving' } }).hasAttribute('data-urgent')).toBe(false);
});

test('a failure: urgent, with its reason and « Réessayer »', () => {
  const onRetry = vi.fn();
  const root = title({ state: { kind: 'failed', message: 'Espace plein.' }, onRetry });
  expect(root.hasAttribute('data-urgent')).toBe(true);
  expect(root.querySelector('.dw-title-state')?.textContent).toContain('Espace plein.');
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('in memory only: urgent too (nothing is kept)', () => {
  expect(title({ memory: true }).hasAttribute('data-urgent')).toBe(true);
});
