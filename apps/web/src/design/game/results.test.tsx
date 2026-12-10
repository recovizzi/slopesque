// @vitest-environment happy-dom
// The game pieces (2): the results' markup (the card games' classes, the points written once), what comes next for
// the host and for the others, an announcement, the rules window (Escape closes it, the focus goes back).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { Announce, Badge, HostNext, ResultsPanel, ResultSteps, RulesModal, RulesSection, ScoreRow } from '..';
import { pointsText } from './ResultsPanel';
import { outline } from '../../testing/outline';

describe('results', () => {
  test('a panel: its title, its note, its rows in a list, then its footer', () => {
    expect(
      outline(
        <ResultsPanel title="Manche 3" note="Garde faite de 12" footer={<b>suite</b>} className="cg-results">
          <li>x</li>
        </ResultsPanel>,
      ),
    ).toEqual({
      tag: 'div',
      classes: ['cg-results', 'results-panel'],
      children: [
        { tag: 'h3', classes: ['results-panel-title'], children: ['Manche 3'] },
        { tag: 'p', classes: ['align-center', 'note'], children: ['Garde faite de 12'] },
        { tag: 'ol', classes: ['results-panel-list'], children: [{ tag: 'li', children: ['x'] }] },
        { tag: 'b', children: ['suite'] },
      ],
    });
    expect(outline(<ResultsPanel title="Tous passent" />)).toEqual({
      tag: 'div',
      classes: ['results-panel'],
      children: [{ tag: 'h3', classes: ['results-panel-title'], children: ['Tous passent'] }],
    });
  });
  test('a row: the place, the dot, the player and his line, a badge, a column, the points', () => {
    expect(
      outline(
        <ScoreRow
          rank={1}
          color="red"
          who="Léa"
          detail="à 3 %"
          badge={<Badge>Preneur</Badge>}
          extra="81 pts"
          points={12}
        />,
      ),
    ).toEqual({
      tag: 'li',
      classes: ['score-row'],
      attrs: { style: '--c:red' },
      children: [
        { tag: 'span', classes: ['score-row-rank'], children: ['1'] },
        { tag: 'span', classes: ['dot'], attrs: { style: '--c:red' } },
        {
          tag: 'span',
          classes: ['score-row-who'],
          children: ['Léa', { tag: 'small', classes: ['score-row-detail'], children: ['à 3 %'] }],
        },
        { tag: 'span', classes: ['tag'], children: ['Preneur'] },
        { tag: 'span', classes: ['score-row-extra'], children: ['81 pts'] },
        { tag: 'span', classes: ['pts', 'score-row-points'], children: ['+12'] },
      ],
    });
  });
  test("the points: signed, negative in red, a robot's « — » says why", () => {
    expect([pointsText(0), pointsText(25), pointsText(-40), pointsText('42 %'), pointsText(null)]).toEqual([
      '+0',
      '+25',
      '-40',
      '42 %',
      '—',
    ]);
    expect([pointsText(0, '0'), pointsText(-5, '0')]).toEqual(['0', '-5']);
    expect(html(<ScoreRow who="Léa" points={0} zero="0" />)).toContain('class="score-row-points pts">0<');
    expect(html(<ScoreRow who="Léa" points={-40} />)).toContain('class="score-row-points pts is-negative">-40<');
    const bot = html(<ScoreRow who="Biscotte" bot points={null} />);
    expect(bot).toMatch(/^<li class="score-row is-bot">/);
    expect(bot).toContain('title="Un robot : pas de points">—</span>');
    expect(html(<ScoreRow who="Nous" points={null} />)).not.toContain('title=');
  });
});

describe('the results in three steps', () => {
  test('the outcome under the title, toned; the breakdown after the rows; the details closed, then the footer', () => {
    expect(
      outline(
        <ResultsPanel
          title="Léa gagne sa Garde"
          outcome="Contrat rempli de 12 points"
          tone="ok"
          breakdown={<b>étapes</b>}
          details={<i>calcul</i>}
          footer={<u>suite</u>}
        >
          <li>x</li>
        </ResultsPanel>,
      ),
    ).toEqual({
      tag: 'div',
      classes: ['results-panel'],
      children: [
        { tag: 'h3', classes: ['results-panel-title'], children: ['Léa gagne sa Garde'] },
        { tag: 'p', classes: ['is-ok', 'results-panel-outcome'], children: ['Contrat rempli de 12 points'] },
        { tag: 'ol', classes: ['results-panel-list'], children: [{ tag: 'li', children: ['x'] }] },
        { tag: 'b', children: ['étapes'] },
        {
          tag: 'details',
          classes: ['results-panel-details'],
          children: [
            { tag: 'summary', classes: ['results-panel-summary'], children: ['Le détail du calcul'] },
            { tag: 'i', children: ['calcul'] },
          ],
        },
        { tag: 'u', children: ['suite'] },
      ],
    });
    expect(html(<ResultsPanel title="t" outcome="Chute de 2 points" tone="danger" />)).toContain(
      '<p class="results-panel-outcome is-danger">Chute de 2 points</p>',
    );
    expect(html(<ResultsPanel title="t" outcome="Manche 3" details="d" detailsLabel="La feuille" />)).toContain(
      '<p class="results-panel-outcome">Manche 3</p><details class="results-panel-details"><summary class="results-panel-summary">La feuille</summary>',
    );
  });
  test('the steps: a label and a value each, a total apart', () => {
    expect(
      outline(
        <ResultSteps
          steps={[
            { label: 'À faire', value: '41 points' },
            { label: 'Valeur', value: '+94', total: true },
          ]}
        />,
      ),
    ).toEqual({
      tag: 'dl',
      classes: ['result-steps'],
      children: [
        {
          tag: 'div',
          classes: ['result-step'],
          children: [
            { tag: 'dt', children: ['À faire'] },
            { tag: 'dd', children: ['41 points'] },
          ],
        },
        {
          tag: 'div',
          classes: ['is-total', 'result-step'],
          children: [
            { tag: 'dt', children: ['Valeur'] },
            { tag: 'dd', children: ['+94'] },
          ],
        },
      ],
    });
  });
  test('the details: reached from the keyboard, a native disclosure (Enter or a click opens it, again closes it)', async () => {
    render(<ResultsPanel title="t" details={<p>Prime du contrat</p>} />);
    const summary = screen.getByText('Le détail du calcul'),
      box = summary.closest('details')!;
    expect(box.open).toBe(false);
    await userEvent.tab();
    expect(document.activeElement).toBe(summary); // a <summary>: focusable, Enter and Space act on it (the browser's)
    await userEvent.click(summary);
    expect(box.open).toBe(true);
    await userEvent.click(summary);
    expect(box.open).toBe(false);
  });
});

describe('what comes next', () => {
  test("the others: the line saying the host starts it (or nothing); the host's button", () => {
    expect(outline(<HostNext host={false} />)).toEqual({
      tag: 'p',
      classes: ['note'],
      children: ["L'hôte lance la manche suivante."],
    });
    expect(html(<HostNext host={false} waiting={null} />)).toBe('');
    expect(outline(<HostNext host label="Donne suivante" size="big" action="cards-deal" />)).toEqual({
      tag: 'button',
      classes: ['big', 'btn'],
      attrs: { type: 'button', 'data-action': 'cards-deal' },
      children: ['Donne suivante'],
    });
    expect(outline(<HostNext host>{<i>two buttons</i>}</HostNext>)).toEqual({ tag: 'i', children: ['two buttons'] });
  });
  test('the host clicks', async () => {
    const next = vi.fn();
    render(<HostNext host onNext={next} />);
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle manche' }));
    expect(next).toHaveBeenCalledOnce();
  });
});

test('an announcement: its small line, its text, its pill; still: no animation', () => {
  expect(
    outline(
      <Announce kicker="Fin des enchères" highlight="Garde" className="take">
        Léa prend
      </Announce>,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['announce-box', 'take'],
    children: [
      { tag: 'small', children: ['Fin des enchères'] },
      'Léa prend',
      { tag: 'span', classes: ['ann-bid'], children: ['Garde'] },
    ],
  });
  expect(outline(<Announce still>Tapis</Announce>)).toEqual({
    tag: 'div',
    classes: ['announce-box', 'is-still'],
    children: ['Tapis'],
  });
});

describe('rules', () => {
  test('a section: its title, its text', () =>
    expect(
      outline(
        <RulesSection title="But">
          <p>Gagner.</p>
        </RulesSection>,
      ),
    ).toEqual({
      tag: 'section',
      children: [
        { tag: 'h3', children: ['But'] },
        { tag: 'p', children: ['Gagner.'] },
      ],
    }));
  test('the window: large, its ✕, closed by Escape, the focus back on « Règles du jeu »', async () => {
    function Game() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Règles du jeu</button>
          {open && (
            <RulesModal title="Tarot — les règles" onClose={() => setOpen(false)}>
              <RulesSection title="But">
                <p>Gagner.</p>
              </RulesSection>
            </RulesModal>
          )}
        </>
      );
    }
    render(<Game />);
    const trigger = screen.getByRole('button', { name: 'Règles du jeu' });
    await userEvent.click(trigger);
    const win = screen.getByRole('dialog', { name: 'Tarot — les règles' });
    expect(win.className).toBe('modal lg rules');
    expect(win.querySelector('.rules-head [aria-label="Fermer"]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
