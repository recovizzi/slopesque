// @vitest-environment happy-dom
// The crowns of a proposition rate on the protocol's scale (openspec: add-proposals-app, « Envie en couronnes »): the
// library's CrownRating keeps its own maximum (design/ reads no protocol value), pinned here to the server's
// RATING_MAX — the slider's maximum, and the value Fin gives, are the highest rating `proposal:rate` accepts.
import { RATING_MAX, type ProposalRating } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Rating } from './Rating';

afterEach(cleanup);

const rating: ProposalRating = { count: 0, mine: null, othersAverage: null, othersCount: null };

test('the crowns’ maximum is the protocol’s RATING_MAX', () => {
  const onRate = vi.fn();
  render(<Rating title="Une idée" rating={rating} onRate={onRate} offline={false} />);
  const slider = screen.getByRole('slider');
  expect(slider.getAttribute('aria-valuemax')).toBe(String(RATING_MAX));
  fireEvent.keyDown(slider, { key: 'End' });
  fireEvent.keyDown(slider, { key: 'Enter' });
  expect(onRate).toHaveBeenCalledWith(RATING_MAX);
});
