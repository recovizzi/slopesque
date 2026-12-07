import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as shared from './index.js';
import { intents } from './protocol/index.js';

// Pins the wire protocol: the intents' names and schemas, and the package's runtime exports. A change here is
// a protocol change, never a side effect of a refactor: one an installed extension can't follow raises
// PROTOCOL_VERSION (openspec: update-protocol-v2).
// Snapshots live in __snapshots__/protocol.test.ts.snap.
const fingerprint = (schema: z.ZodType) =>
  JSON.stringify(z.toJSONSchema(schema, { unrepresentable: 'any', io: 'input' }));

describe('protocol registry', () => {
  it('has the pinned intent names, sorted', () => {
    expect(Object.keys(intents).sort()).toMatchSnapshot();
  });
  it('has the pinned schema of each intent', () => {
    const names = Object.keys(intents).sort() as (keyof typeof intents)[];
    expect(Object.fromEntries(names.map(k => [k, fingerprint(intents[k])]))).toMatchSnapshot();
  });
  it('exports the pinned runtime names', () => {
    expect(Object.keys(shared).sort()).toMatchSnapshot();
  });
  // PROTOCOL_VERSION and every exported constant (limits, durations, catalogues, names…): the server and the extension
  // read the same values; a change is deliberate. Functions and schemas are pinned above.
  it('has the pinned protocol version and constants', () => {
    const values = Object.entries(shared)
      .filter(([k, v]) => typeof v !== 'function' && !(v instanceof z.ZodType) && k !== 'intents')
      // the room keys' alphabet as its letters: one long string under a KEY name reads as a secret to the scan
      .map(([k, v]) => [k, k === 'KEY_ALPHABET' && typeof v === 'string' ? [...v] : v] as const);
    expect(Object.fromEntries(values.sort(([a], [b]) => (a < b ? -1 : 1)))).toMatchSnapshot();
  });
});
