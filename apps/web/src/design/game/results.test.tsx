// @vitest-environment happy-dom
// The game pieces (2): the results' markup (the card games' classes, the points written once), what comes next for
// the host and for the others, an announcement, the rules window (Escape closes it, the focus goes back).
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Announce, Badge, HostNext, ResultsPanel, ResultSteps, RulesModal, RulesSection, ScoreRow } from '..';
import { pointsText } from './ResultsPanel';

afterEach(cleanup);

describe('results', () => {
  test('a panel: its title, its note, its rows in a list, then its footer', () => {
    expect(
      html(
        <ResultsPanel title="Manche 3" note="Garde faite de 12" footer={<b>suite</b>} className="cg-results">
          <li>x</li>
        </ResultsPanel>,
      ),
    ).toBe(
      '<div class="results-panel cg-results"><h3 class="results-panel-title">Manche 3</h3>' +
        '<p class="note align-center">Garde faite de 12</p><ol class="results-panel-list"><li>x</li></ol><b>suite</b></div>',
    );
    expect(html(<ResultsPanel title="Tous passent" />)).toBe(
      '<div class="results-panel"><h3 class="results-panel-title">Tous passent</h3></div>',
    );
  });
  test('a row: the place, the dot, the player and his line, a badge, a column, the points', () => {
    expect(
      html(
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
    ).toBe(
      '<li class="score-row" style="--c:red"><span class="score-row-rank">1</span>' +
        '<span class="dot" style="--c:red"></span><span class="score-row-who">Léa' +
        '<small class="score-row-detail">à 3 %</small></span><span class="tag">Preneur</span>' +
        '<span class="score-row-extra">81 pts</span><span class="score-row-points pts">+12</span></li>',
    );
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
      html(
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
    ).toBe(
      '<div class="results-panel"><h3 class="results-panel-title">Léa gagne sa Garde</h3>' +
        '<p class="results-panel-outcome is-ok">Contrat rempli de 12 points</p><ol class="results-panel-list"><li>x</li></ol>' +
        '<b>étapes</b><details class="results-panel-details"><summary class="results-panel-summary">Le détail du calcul' +
        '</summary><i>calcul</i></details><u>suite</u></div>',
    );
    expect(html(<ResultsPanel title="t" outcome="Chute de 2 points" tone="danger" />)).toContain(
      '<p class="results-panel-outcome is-danger">Chute de 2 points</p>',
    );
    expect(html(<ResultsPanel title="t" outcome="Manche 3" details="d" detailsLabel="La feuille" />)).toContain(
      '<p class="results-panel-outcome">Manche 3</p><details class="results-panel-details"><summary class="results-panel-summary">La feuille</summary>',
    );
  });
  test('the steps: a label and a value each, a total apart', () => {
    expect(
      html(
        <ResultSteps
          steps={[
            { label: 'À faire', value: '41 points' },
            { label: 'Valeur', value: '+94', total: true },
          ]}
        />,
      ),
    ).toBe(
      '<dl class="result-steps"><div class="result-step"><dt>À faire</dt><dd>41 points</dd></div>' +
        '<div class="result-step is-total"><dt>Valeur</dt><dd>+94</dd></div></dl>',
    );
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
    expect(html(<HostNext host={false} />)).toBe('<p class="note">L&#x27;hôte lance la manche suivante.</p>');
    expect(html(<HostNext host={false} waiting={null} />)).toBe('');
    expect(html(<HostNext host label="Donne suivante" size="big" action="cards-deal" />)).toBe(
      '<button class="btn big" type="button" data-action="cards-deal">Donne suivante</button>',
    );
    expect(html(<HostNext host>{<i>two buttons</i>}</HostNext>)).toBe('<i>two buttons</i>');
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
    html(
      <Announce kicker="Fin des enchères" highlight="Garde" className="take">
        Léa prend
      </Announce>,
    ),
  ).toBe(
    '<div class="announce-box take"><small>Fin des enchères</small>Léa prend<span class="ann-bid">Garde</span></div>',
  );
  expect(html(<Announce still>Tapis</Announce>)).toBe('<div class="announce-box is-still">Tapis</div>');
});

describe('rules', () => {
  test('a section: its title, its text', () =>
    expect(
      html(
        <RulesSection title="But">
          <p>Gagner.</p>
        </RulesSection>,
      ),
    ).toBe('<section><h3>But</h3><p>Gagner.</p></section>'));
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
