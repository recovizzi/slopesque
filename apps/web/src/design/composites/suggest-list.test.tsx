// @vitest-environment happy-dom
// SuggestList: the options of a list shown above a field, the chosen one moved by the owner, taken by a click that
// leaves the focus in the field.
import { act, render, renderHook, screen } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { SuggestList, useSuggestList } from '..';

const ITEMS = [{ code: 'rire' }, { code: 'riz' }, { code: 'rhum' }];
const field = () => document.body.appendChild(document.createElement('input'));

test('hidden until something is shown; an empty list hides it again', () => {
  const { result } = renderHook(() => useSuggestList<{ code: string }>());
  expect(result.current.isOpen).toBe(false);
  act(() => result.current.show(ITEMS, field()));
  expect(result.current.isOpen).toBe(true);
  act(() => result.current.show([], field()));
  expect(result.current.isOpen).toBe(false);
});

test('↑ ↓ move the choice round; the same list keeps it, another list starts again', () => {
  const { result } = renderHook(() => useSuggestList<{ code: string }>());
  const input = field();
  act(() => result.current.show(ITEMS, input));
  act(() => result.current.move(-1));
  expect(result.current.current).toEqual({ code: 'rhum' });
  act(() => result.current.show(ITEMS, input));
  expect(result.current.current).toEqual({ code: 'rhum' });
  act(() => result.current.show([{ code: 'rat' }], input));
  expect(result.current.current).toEqual({ code: 'rat' });
  act(() => result.current.hide());
  expect(result.current.current).toBeUndefined();
});

test('the options are a listbox with the choice selected; a click takes one and keeps the focus', () => {
  const { result } = renderHook(() => useSuggestList<{ code: string }>());
  act(() => result.current.show(ITEMS, field()));
  const onChoose = vi.fn();
  render(<SuggestList list={result.current} onChoose={onChoose} renderItem={it => `:${it.code}:`} className="mine" />);
  expect(screen.getByRole('listbox').className).toBe('suggest-list mine');
  const options = screen.getAllByRole('option');
  expect(options.map(o => o.textContent)).toEqual([':rire:', ':riz:', ':rhum:']);
  expect(options.map(o => o.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
  const prevented = !fireEvent.mouseDown(options[1]!);
  expect(prevented).toBe(true);
  expect(onChoose).toHaveBeenCalledWith({ code: 'riz' });
});
