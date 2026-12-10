// A test fails on a `console.error` it did not declare (React's « not wrapped in act », a key warning, an unhandled
// failure logged): the message is held while the test runs and `take()` names what nobody expected. A test that
// provokes one declares it with `expectConsoleError(/message/)`, which also keeps the log quiet.
export interface ConsoleGuard {
  /** What the console was asked to print. */
  record: (args: unknown[]) => void;
  /** Declares a message the running test provokes. */
  expect: (pattern: RegExp) => void;
  /** The unexpected messages, then forgets them and the declarations. */
  take: () => string[];
}

const text = (args: unknown[]) => args.map(a => (a instanceof Error ? a.message : String(a))).join(' ');

export function consoleGuard(): ConsoleGuard {
  let expected: RegExp[] = [];
  let unexpected: string[] = [];
  return {
    record: args => {
      const line = text(args);
      if (!expected.some(p => p.test(line))) unexpected.push(line);
    },
    expect: pattern => {
      expected.push(pattern);
    },
    take: () => {
      const found = unexpected;
      expected = [];
      unexpected = [];
      return found;
    },
  };
}

export const guard = consoleGuard();

/** Declares, for the running test, a `console.error` it provokes on purpose. */
export const expectConsoleError = (pattern: RegExp) => guard.expect(pattern);
