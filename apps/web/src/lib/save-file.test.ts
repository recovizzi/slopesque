// @vitest-environment happy-dom
// A file saved by the browser: the hidden link given its blob's address and the name, clicked, the address dropped
// later (not at once: the download may not have started).
import { afterEach, expect, test, vi } from 'vitest';
import { saveAs } from './save-file';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('the link clicked with the blob and the name, its address dropped after 30 s', () => {
  vi.useFakeTimers();
  const blob = new Blob(['a;b'], { type: 'text/csv' });
  const make = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
  const drop = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const a = document.createElement('a');
  const click = vi.spyOn(a, 'click').mockImplementation(() => {});
  saveAs(a, blob, 'slopesque-propositions.csv');
  expect(make).toHaveBeenCalledWith(blob);
  expect(a.href).toBe('blob:file');
  expect(a.download).toBe('slopesque-propositions.csv');
  expect(click).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(29_999);
  expect(drop).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(drop).toHaveBeenCalledWith('blob:file');
});
