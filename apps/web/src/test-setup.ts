// What every web test file starts with (vite.config.ts, test.setupFiles): React told it runs under a test (`act`
// warnings are then real ones), and what a test rendered removed after it (no `afterEach(cleanup)` in a test).
import nodeConsole from 'node:console';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanup);

// happy-dom does not load an iframe's page and says so, for each one, on the console it was made with (the process's
// own, not the test's: the Navigateur shows pages in iframes). That one message is the expected outcome; anything else
// still reaches the console.
const error = nodeConsole.error.bind(nodeConsole);
nodeConsole.error = (...args: unknown[]) => {
  if (/Iframe page loading is disabled/.test((args[0] as { message?: string } | undefined)?.message ?? '')) return;
  error(...args);
};
