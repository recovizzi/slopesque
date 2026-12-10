// @vitest-environment happy-dom
// The ?kit section of the SuggestList mounts a list shown by an effect that depends on `show`: it settles on its three
// options, and `show`, `hide` and `move` keep their identity from one render to the next (the effect does not run again).
import { render, renderHook, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useSuggestList } from '../../design';
import SuggestLists from './composites/SuggestLists';

test('the section renders its list once, with the first option chosen', () => {
  render(<SuggestLists />);
  const options = screen.getAllByRole('option');
  expect(options.map(o => o.textContent)).toEqual([':rire:', ':rigoler:', ':riz:']);
  expect(options[0]?.getAttribute('aria-selected')).toBe('true');
});

test('the hook’s functions are the same at every render', () => {
  const { result, rerender } = renderHook(() => useSuggestList<{ code: string }>());
  const first = result.current;
  rerender();
  expect(result.current.show).toBe(first.show);
  expect(result.current.hide).toBe(first.hide);
  expect(result.current.move).toBe(first.move);
});
