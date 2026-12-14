// @vitest-environment happy-dom
// The print check's views (TS-IMP-05): nothing to say, or each risk in a sentence with its dot; a click on a risk
// chooses its element, its fix is offered by name (none for a stroke); the marks' switch; the page list's dot.
import type { PrintAlert } from '@slopesque/book';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NOTHING_TO_SAY, PrintCheckSection, type PrintCheckSectionProps } from './PrintCheckSection';
import { PrintDot } from './PrintDot';

const ALERTS: PrintAlert[] = [
  {
    key: 'safe:t',
    rule: 'safe',
    level: 'danger',
    layerIds: ['t'],
    message: 'Le texte « Arc-en-ciel » entre dans la zone de sécurité : il pourrait être coupé à l’impression.',
    fix: 'into-safe',
  },
  {
    key: 'bleed:s',
    rule: 'bleed',
    level: 'warn',
    layerIds: ['s'],
    message:
      'La forme « Sapin » touche le bord sans aller jusqu’au bout du fond perdu : un liseré blanc pourrait apparaître à la coupe.',
    fix: 'extend-bleed',
  },
  {
    key: 'stroke:l',
    rule: 'stroke',
    level: 'warn',
    layerIds: ['l'],
    message: 'Le dessin « Pluie » a un trait de 0,2 pt : sous 0,25 pt, il risque de ne pas s’imprimer.',
    fix: null,
  },
];

function section(o: Partial<PrintCheckSectionProps> = {}) {
  const p: PrintCheckSectionProps = {
    alerts: ALERTS,
    onChoose: vi.fn(),
    onFix: vi.fn(),
    marksShown: true,
    onMarksShown: vi.fn(),
    ...o,
  };
  render(<PrintCheckSection {...p} />);
  return p;
}

describe('the « Impression » section', () => {
  it('says there is nothing to say', () => {
    section({ alerts: [] });
    const s = screen.getByRole('region', { name: 'Impression' });
    expect(within(s).getByText(NOTHING_TO_SAY)).toBeTruthy();
    expect(within(s).queryAllByRole('listitem')).toHaveLength(0);
  });

  it('says each risk, red for a danger; a click chooses its element', async () => {
    const p = section();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0].classList.contains('is-danger')).toBe(true);
    expect(items[1].classList.contains('is-warn')).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: /Arc-en-ciel/ }));
    expect(p.onChoose).toHaveBeenCalledWith(['t']);
  });

  it('offers each fix by its name, none for a thin stroke', async () => {
    const p = section();
    const [, , stroke] = screen.getAllByRole('listitem');
    expect(within(stroke).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Rentrer dans la zone de sécurité' }));
    expect(p.onFix).toHaveBeenCalledWith(ALERTS[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Étendre jusqu’au fond perdu' }));
    expect(p.onFix).toHaveBeenLastCalledWith(ALERTS[1]);
    expect(p.onChoose).not.toHaveBeenCalled();
  });

  it('shows or hides the print marks', async () => {
    const p = section({ marksShown: true });
    const marks = screen.getByRole('switch', { name: 'Repères d’impression' });
    expect(marks.getAttribute('aria-checked')).toBe('true');
    await userEvent.click(marks);
    expect(p.onMarksShown).toHaveBeenCalledWith(false);
  });
});

describe('the page list’s dot', () => {
  it('nothing without alert; orange for warnings; red with a danger; said', () => {
    const { container, rerender } = render(<PrintDot warn={0} danger={0} />);
    expect(container.childElementCount).toBe(0);
    rerender(<PrintDot warn={1} danger={0} />);
    expect(screen.getByRole('img', { name: '1 alerte d’impression' }).getAttribute('data-level')).toBe('warn');
    rerender(<PrintDot warn={1} danger={1} />);
    expect(screen.getByRole('img', { name: '2 alertes d’impression' }).getAttribute('data-level')).toBe('danger');
  });
});
