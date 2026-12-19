// @vitest-environment happy-dom
// The print check's views (F-097d, F-097e): the Impression tab — « Cette page »: nothing to say, or each
// risk in a sentence with its dot; a click on a risk chooses its element, its fix is offered by name (none for a
// stroke), « Contrôler » / « Contrôlé » beside it (a checked one tinted, still listed); « Tout le livre »: the book's
// lines first, then each page's alerts under its name, « Vérification des pages… » while they are read; nothing to
// change where the book is only read; the marks' switch —, and the page list's dot.
import type { BookAlert, PrintAlert } from '@slopesque/book';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NOTHING_TO_SAY, PrintCheckSection, type PrintCheckSectionProps } from './PrintCheckSection';
import { PrintDot } from './PrintDot';

const ALERTS: PrintAlert[] = [
  {
    key: 'safe:top:t',
    checked: false,
    rule: 'safe',
    level: 'danger',
    layerIds: ['t'],
    message: 'Le texte « Arc-en-ciel » entre dans la zone de sécurité : il pourrait être coupé à l’impression.',
    fix: 'into-safe',
  },
  {
    key: 'bleed:left:s',
    checked: false,
    rule: 'bleed',
    level: 'warn',
    layerIds: ['s'],
    message:
      'La forme « Sapin » touche le bord sans aller jusqu’au bout du fond perdu : un liseré blanc pourrait apparaître à la coupe.',
    fix: 'extend-bleed',
  },
  {
    key: 'stroke:0.20:l',
    checked: true,
    rule: 'stroke',
    level: 'warn',
    layerIds: ['l'],
    message: 'Le dessin « Pluie » a un trait de 0,2 pt : sous 0,25 pt, il risque de ne pas s’imprimer.',
    fix: null,
  },
];

const LINE: BookAlert = {
  key: 'sheets:14',
  checked: false,
  rule: 'sheets',
  message: 'Pour l’imprimer, un livre agrafé se plie par feuilles de 4 pages : il manque 2 pages intérieures.',
  fill: 2,
  rebind: null,
};

function section(o: Partial<PrintCheckSectionProps> = {}) {
  const p: PrintCheckSectionProps = {
    filter: 'page',
    onFilter: vi.fn(),
    page: { id: 'p4', label: '4', alerts: ALERTS },
    lines: [LINE],
    report: {
      pages: [
        { pageId: 'p2', label: '2', name: 'Page 2', alerts: [ALERTS[1]] },
        { pageId: 'p4', label: '4', name: 'La forêt', alerts: ALERTS },
      ],
      unread: [],
    },
    onChoose: vi.fn(),
    onFix: vi.fn(),
    onCheck: vi.fn(),
    bindingFix: { fill: vi.fn(), rebind: vi.fn() },
    marksShown: true,
    onMarksShown: vi.fn(),
    ...o,
  };
  render(<PrintCheckSection {...p} />);
  return p;
}

describe('the Impression tab, « Cette page »', () => {
  it('says there is nothing to say', () => {
    section({ page: { id: 'p4', label: '4', alerts: [] } });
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
    expect(p.onChoose).toHaveBeenCalledWith('p4', ALERTS[0]);
  });

  it('offers each fix by its name, none for a thin stroke', async () => {
    const p = section();
    const [, , stroke] = screen.getAllByRole('listitem');
    expect(within(stroke).queryByRole('button', { name: /Étendre|Rentrer|Réduire/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Rentrer dans la zone de sécurité' }));
    expect(p.onFix).toHaveBeenCalledWith('p4', ALERTS[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Étendre jusqu’au fond perdu' }));
    expect(p.onFix).toHaveBeenLastCalledWith('p4', ALERTS[1]);
    expect(p.onChoose).not.toHaveBeenCalled();
  });

  it('« Contrôler » checks an alert; a checked one says « Contrôlé », tinted, still listed, and gives it back', async () => {
    const p = section();
    const [safe, , stroke] = screen.getAllByRole('listitem');
    await userEvent.click(within(safe).getByRole('button', { name: 'Contrôler' }));
    expect(p.onCheck).toHaveBeenCalledWith('p4', 'safe:top:t');
    expect(stroke.classList.contains('is-checked')).toBe(true);
    const done = within(stroke).getByRole('button', { name: 'Contrôlé' });
    expect(done.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(done);
    expect(p.onCheck).toHaveBeenLastCalledWith('p4', 'stroke:0.20:l');
  });

  it('changes nothing where the book is only read', () => {
    section({ onFix: null, onCheck: null, bindingFix: null });
    expect(screen.queryByRole('button', { name: /Contrôl|Rentrer|Étendre/ })).toBeNull();
  });

  it('switches to the whole book, and shows or hides the print marks', async () => {
    const p = section();
    await userEvent.click(screen.getByRole('button', { name: 'Tout le livre' }));
    expect(p.onFilter).toHaveBeenCalledWith('book');
    const marks = screen.getByRole('switch', { name: 'Repères d’impression' });
    expect(marks.getAttribute('aria-checked')).toBe('true');
    await userEvent.click(marks);
    expect(p.onMarksShown).toHaveBeenCalledWith(false);
  });
});

describe('the Impression tab, « Tout le livre »', () => {
  it('lists the book’s lines first, then each page’s alerts under its name', async () => {
    const p = section({ filter: 'book' });
    const lists = screen.getAllByRole('list');
    expect(lists.map(l => l.getAttribute('aria-label'))).toEqual([
      'Reliure',
      'Alertes de la page 2',
      'Alertes de la page 4',
    ]);
    expect(screen.getByRole('heading', { name: '4 La forêt' })).toBeTruthy();
    await userEvent.click(within(lists[1]).getByRole('button', { name: /Sapin/ }));
    expect(p.onChoose).toHaveBeenCalledWith('p2', ALERTS[1]);
    await userEvent.click(within(lists[0]).getByRole('button', { name: 'Contrôler' }));
    expect(p.onCheck).toHaveBeenCalledWith(null, 'sheets:14');
    await userEvent.click(within(lists[0]).getByRole('button', { name: 'Ajouter 2 pages' }));
    expect(p.bindingFix?.fill).toHaveBeenCalledOnce();
  });

  it('says it reads the pages, then nothing to say', () => {
    section({ filter: 'book', report: null, lines: [] });
    expect(screen.getByText('Vérification des pages…')).toBeTruthy();
  });

  it('says nothing to say for a book without alerts', () => {
    section({ filter: 'book', report: { pages: [], unread: [] }, lines: [] });
    expect(screen.getByText(NOTHING_TO_SAY)).toBeTruthy();
  });

  it('says the pages it could not read, never « Rien à signaler » while one is unread', () => {
    section({ filter: 'book', report: { pages: [], unread: ['p3'] }, lines: [] });
    expect(screen.getByText('1 page n’a pas pu être contrôlée.')).toBeTruthy();
    expect(screen.queryByText(NOTHING_TO_SAY)).toBeNull();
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
