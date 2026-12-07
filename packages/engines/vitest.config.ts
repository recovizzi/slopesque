import { defineConfig } from 'vitest/config';

// Pure rules, no I/O: a test that plays whole games (the robots' duels) names its own longer timeout where it is set.
// The explicit delay keeps the suite steady when the machine is busy with the other packages' tests.
export default defineConfig({ test: { testTimeout: 15_000 } });
