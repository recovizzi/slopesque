// @vitest-environment happy-dom
// The library's pointer drag: past its threshold only; a drop where it is let go, the click that ends it swallowed and
// only that one; Escape and a cancelled pointer stop it without a drop (Escape taken before the layered pieces); a
// finger holds first, a finger that moves before does nothing; unmounted in the middle of a gesture, nothing more.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { usePointerDrag, useEscape, type PointerDragOptions } from '.';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

function setup(o: Partial<PointerDragOptions<string>> = {}) {
  const calls: string[] = [];
  const onClick = vi.fn();
  const opts: PointerDragOptions<string> = {
    onPick: (w, at) => calls.push(`pick ${w} ${at.clientX}`),
    onMove: (w, at) => calls.push(`move ${w} ${at.clientX}`),
    onDrop: (w, at) => calls.push(`drop ${w} ${at.clientX}`),
    onStop: w => calls.push(`stop ${w}`),
    ...o,
  };
  function Thing() {
    const drag = usePointerDrag(opts);
    return (
      <div role="button" tabIndex={0} onClick={onClick} {...drag.handlers('a')}>
        a
      </div>
    );
  }
  const r = render(<Thing />);
  const el = r.getByRole('button');
  const down = (type = 'mouse', x = 10) =>
    fireEvent.pointerDown(el, { pointerType: type, button: 0, clientX: x, clientY: 10 });
  const move = (x: number) => fireEvent.pointerMove(window, { clientX: x, clientY: 10 });
  const up = (x: number) => fireEvent.pointerUp(window, { clientX: x, clientY: 10 });
  return { calls, onClick, el, down, move, up, ...r };
}

test('past its threshold only: a small move is a click', () => {
  const t = setup();
  t.down();
  t.move(14);
  t.up(14);
  fireEvent.click(t.el);
  expect(t.calls).toEqual([]);
  expect(t.onClick).toHaveBeenCalledTimes(1);
});

test('a drag picks, moves, drops where let go; its click is swallowed, the next one is a click', async () => {
  const t = setup();
  t.down();
  t.move(30);
  t.move(40);
  t.up(45);
  expect(t.calls).toEqual(['pick a 30', 'move a 30', 'move a 40', 'drop a 45', 'stop a']);
  fireEvent.click(t.el);
  expect(t.onClick).not.toHaveBeenCalled();
  // a drag that ends elsewhere gives no click: the next one (Entrée, a click) is not eaten
  await act(() => new Promise(r => setTimeout(r)));
  fireEvent.click(t.el);
  expect(t.onClick).toHaveBeenCalledTimes(1);
});

test('Escape stops it without a drop, before the layered pieces; let go after, nothing', () => {
  const closed = vi.fn();
  function Layer() {
    useEscape(closed);
    return null;
  }
  render(<Layer />);
  const t = setup();
  t.down();
  t.move(30);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(t.calls).toEqual(['pick a 30', 'move a 30', 'stop a']);
  expect(closed).not.toHaveBeenCalled();
  t.move(60);
  t.up(60);
  expect(t.calls).toHaveLength(3);
  fireEvent.click(t.el);
  expect(t.onClick).not.toHaveBeenCalled();
  // no drag under way: Escape is the layer's
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(closed).toHaveBeenCalledTimes(1);
});

test('a cancelled pointer stops it without a drop', () => {
  const t = setup();
  t.down();
  t.move(30);
  fireEvent.pointerCancel(window, { clientX: 30, clientY: 10 });
  expect(t.calls.at(-1)).toBe('stop a');
  expect(t.calls.some(c => c.startsWith('drop'))).toBe(false);
});

test('a finger holds still first; one that moves before does nothing', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const t = setup({ holdTouch: true });
  t.down('touch');
  t.move(40);
  act(() => vi.advanceTimersByTime(600));
  t.up(40);
  expect(t.calls).toEqual([]);
  t.down('touch');
  t.move(15);
  act(() => vi.advanceTimersByTime(600));
  expect(t.calls).toEqual(['pick a 10']);
  t.move(50);
  t.up(50);
  expect(t.calls).toEqual(['pick a 10', 'move a 50', 'drop a 50', 'stop a']);
});

test('unmounted in the middle of a gesture: its listeners and its timer go', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const t = setup({ holdTouch: true });
  t.down();
  t.move(30);
  t.unmount();
  t.move(50);
  t.up(50);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(t.calls).toEqual(['pick a 30', 'move a 30']);
  const u = setup({ holdTouch: true });
  u.down('touch');
  u.unmount();
  act(() => vi.advanceTimersByTime(600));
  expect(u.calls).toEqual([]);
});
