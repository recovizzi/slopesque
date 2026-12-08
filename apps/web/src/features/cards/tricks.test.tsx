// The pieces of the games of tricks (Tricks.tsx; the Tarot, the Coinche) render the markup the stylesheet, the
// animations and the e2e read (classes, data-*).
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { TrickCards, TricksView, TurnLine, WonPile } from './Tricks';

describe('the games of tricks', () => {
  test('whose turn, a trick on the felt or shown again, my pile, a view over the table', () => {
    const name = (s: string) => s.toUpperCase();
    expect(html(<TurnLine turn="me" me="me" name={name} doing="jouer" lead=" · " />)).toBe(' · <b>à toi de jouer</b>');
    expect(html(<TurnLine turn="me" me="me" name={name} doing="jouer" />)).toBe('<b>à toi de jouer</b>');
    expect(html(<TurnLine turn="s1" me="me" name={name} doing="parler" lead=" · " />)).toBe(' · à S1 de parler');
    const plays = [{ by: 's1', card: { id: 'H7' } }];
    expect(html(<TrickCards plays={plays} face={c => <i>{c.id}</i>} name={name} closed />)).toBe(
      '<div class="cg-trick is-closed"><span class="cg-trick-card"><span class="pcard on-table" data-card="H7">' +
        '<i>H7</i></span><small>S1</small></span></div>',
    );
    expect(html(<TrickCards plays={plays} face={c => <i>{c.id}</i>} name={name} plain />)).toContain(
      '<span class="pcard"><i>H7</i></span>',
    );
    const pile = html(<WonPile count={4} me="me" hover title="Tes plis" />);
    expect(pile).toMatch(/^<div class="won-pile" data-won="me" title="Tes plis">/);
    expect(pile.match(/class="won-card"/g)).toHaveLength(3);
    expect(pile).toContain('<b class="won-n">4</b>');
    expect(html(<WonPile count={0} me="me" hover={false} title="x" />)).toBe(
      '<div class="won-pile is-empty" title="x"></div>',
    );
    expect(
      html(
        <TricksView className="x-view" title="Dernier pli">
          x
        </TricksView>,
      ),
    ).toBe('<div class="tricks-view x-view"><div class="tv-panel"><p class="tv-head">Dernier pli</p>x</div></div>');
  });
});
