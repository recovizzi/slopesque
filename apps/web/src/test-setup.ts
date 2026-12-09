// What every web test file starts with (vite.config.ts, test.setupFiles): React told it runs under a test (`act`
// warnings are then real ones), what a test rendered removed after it (no `afterEach(cleanup)` in a test), and a
// `console.error` the test did not declare (`expectConsoleError`) failing it.
import nodeConsole from 'node:console';
import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { guard } from './testing/console';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanup);

// A browser runs a MutationObserver's callback after the change, on its own; happy-dom does the same, outside the
// `act` the test made the change in. The callback runs in one, as a user's event does.
if (typeof MutationObserver !== 'undefined') {
  const Native = MutationObserver;
  globalThis.MutationObserver = class extends Native {
    constructor(callback: MutationCallback) {
      super((records, observer) => {
        act(() => callback(records, observer));
      });
    }
  };
}

// happy-dom does not load an iframe's page and says so, for each one, on the console it was made with (the process's
// own, not the test's: the Navigateur shows pages in iframes). That one message is the expected outcome; anything else
// is held like the test's own.
const record = (...args: unknown[]) => {
  if (/Iframe page loading is disabled/.test((args[0] as { message?: string } | undefined)?.message ?? '')) return;
  guard.record(args);
};
let spies: { mockRestore: () => void }[] = [];
beforeEach(() => {
  spies = [
    vi.spyOn(console, 'error').mockImplementation(record),
    vi.spyOn(nodeConsole, 'error').mockImplementation(record),
  ];
});
afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  const found = guard.take();
  if (found.length > 0) throw new Error(`Unexpected console.error:\n${found.join('\n')}`);
});
