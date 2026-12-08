// The watcher's bar at the Tarot and the Coinche (fix-seating-order, as at every game): the seat I could take named
// on its button, why in the line beside it.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { CoincheWatch } from './coinche/CoincheMe';
import { TarotWatch } from './tarot/TarotMe';

describe('watching the Tarot or the Coinche: the seat I could take (fix-seating-order, as at every game)', () => {
  const act = { send: () => {}, join: () => {}, leave: () => {}, deal: () => {}, kick: () => {}, rules: () => {} };
  const seats = { free: 1, total: 5, mine: false, hand: false, takes: 'Pépin', full: false, waits: true };
  test('a robot’s seat named, my own seat back, a full table said on the button', () => {
    const bar = html(<TarotWatch seats={seats} over={false} act={act} />);
    expect(bar).toContain('data-action="table-join"');
    expect(bar).toContain('Prendre la place de Pépin');
    expect(bar).toContain('Tu regardes la partie. 1 place sur 5 est jouée par un robot');
    expect(html(<CoincheWatch seats={{ ...seats, mine: true }} over act={act} />)).toContain('Reprendre ma place');
    expect(html(<CoincheWatch seats={{ ...seats, free: 0 }} over={false} act={act} />)).toContain('Attendre une place');
    expect(html(<TarotWatch seats={{ ...seats, full: true }} over={false} act={act} />)).toMatch(
      /class="[^"]*cg-join is-error"[^>]*aria-invalid="true"[^>]*>.*Table complète \(5\/5\)/,
    );
  });
});
