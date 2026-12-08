// @vitest-environment happy-dom
// useCopy: the answer of a copy shown for a moment, then gone; its timer cancelled with the piece.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCopy } from '..';

const write = vi.fn<(t: string) => Promise<void>>();
beforeEach(() => {
  vi.useFakeTimers();
  write.mockReset();
  vi.stubGlobal('navigator', { clipboard: { writeText: write } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useCopy', () => {
  test('ok after a copy, back to nothing after its delay', async () => {
    write.mockResolvedValue(undefined);
    const { result } = renderHook(() => useCopy(1000));
    expect(result.current.state).toBe('');
    await act(() => result.current.copy('ABCD'));
    expect(write).toHaveBeenCalledWith('ABCD');
    expect(result.current.state).toBe('ok');
    act(() => void vi.advanceTimersByTime(999));
    expect(result.current.state).toBe('ok');
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current.state).toBe('');
  });
  test('fail when the clipboard and its fallback refuse; a new copy restarts the delay', async () => {
    write.mockRejectedValue(new Error('refused'));
    document.execCommand = () => false;
    const { result } = renderHook(() => useCopy(1000));
    await act(() => result.current.copy('x'));
    expect(result.current.state).toBe('fail');
    act(() => void vi.advanceTimersByTime(600));
    await act(() => result.current.copy('x'));
    act(() => void vi.advanceTimersByTime(600));
    expect(result.current.state).toBe('fail');
    act(() => void vi.advanceTimersByTime(400));
    expect(result.current.state).toBe('');
  });
  test('the piece gone, no timer is left running', async () => {
    write.mockResolvedValue(undefined);
    const { result, unmount } = renderHook(() => useCopy(1000));
    await act(() => result.current.copy('x'));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
