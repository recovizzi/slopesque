// @vitest-environment happy-dom
// SuggestList: the options of a list shown above a field, the chosen one moved by the owner, taken by a click that
// leaves the focus in the field; tied to its field by ids when asked, drawn by its owner's class without the surface.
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
  render(
    <SuggestList shown={result.current.shown} onChoose={onChoose} renderItem={it => `:${it.code}:`} className="mine" />,
  );
  expect(screen.getByRole('listbox').className).toBe('suggest-list mine');
  const options = screen.getAllByRole('option');
  expect(options.map(o => o.textContent)).toEqual([':rire:', ':riz:', ':rhum:']);
  expect(options.map(o => o.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
  const prevented = !fireEvent.mouseDown(options[1]!);
  expect(prevented).toBe(true);
  expect(onChoose).toHaveBeenCalledWith({ code: 'riz' });
});

test("plain data shown: hidden for null; ids for the field, a name, the owner's classes, none chosen", () => {
  const onChoose = vi.fn();
  const { rerender } = render(<SuggestList shown={null} onChoose={onChoose} renderItem={(b: string) => b} />);
  const list = screen.getByRole('listbox', { hidden: true });
  expect(list.hidden).toBe(true);
  expect(list.className).toBe('suggest-list');
  expect(list.id).toBe('');
  rerender(
    <SuggestList
      shown={{ items: ['a.example', 'b.example'], index: -1 }}
      onChoose={onChoose}
      renderItem={b => <span>{b}</span>}
      keyOf={b => b}
      surface={false}
      className="drop"
      optionClassName="drop-row"
      id="f"
      label="Signets"
    />,
  );
  expect(list.hidden).toBe(false);
  expect([list.className, list.id, list.getAttribute('aria-label'), list.getAttribute('style')]).toEqual([
    'drop',
    'f-list',
    'Signets',
    null,
  ]);
  const options = screen.getAllByRole('option');
  expect(options.map(o => [o.id, o.className, o.getAttribute('aria-selected')])).toEqual([
    ['f-0', 'drop-row', 'false'],
    ['f-1', 'drop-row', 'false'],
  ]);
  rerender(
    <SuggestList
      shown={{ items: ['a.example', 'b.example'], index: 1 }}
      onChoose={onChoose}
      renderItem={b => b}
      optionClassName="drop-row"
      id="f"
    />,
  );
  expect(screen.getAllByRole('option').map(o => o.className)).toEqual(['drop-row', 'drop-row on']);
  fireEvent.mouseDown(screen.getAllByRole('option')[0]!);
  expect(onChoose).toHaveBeenCalledWith('a.example');
});
