import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as shared from './index.js';
import { intents } from './protocol.js';

// Pins the wire protocol: the intents' names and schemas, and the package's runtime exports. A change here is
// a protocol change (the published extension depends on it), never a side effect of a refactor.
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
});
