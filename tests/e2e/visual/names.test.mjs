// node --test: a run's folder name is unique, even for runs with the same basename (they overwrote each other).
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { runName, runNames, unique } from './names.mjs';

test('two runs with the same basename get two folders', () => {
  const names = runNames(['/a/final', '/b/final', '/c/final']);
  assert.equal(new Set(names).size, 3);
  for (const n of names) assert.match(n, /^\d-final-[0-9a-f]{6}$/);
});

test('the same run twice on the command line gets two folders', () => {
  const [a, b] = runNames(['/a/final', '/a/final']);
  assert.notEqual(a, b);
});

test('a name is stable and relative paths are resolved', () => {
  assert.equal(runName('x/run', 2), runName(path.resolve('x/run'), 2));
  assert.equal(runName('/x/run', 0), runName('/x/run', 0));
});

test('a collision is refused', () => {
  assert.throws(() => unique(['0-final-abcdef', '0-final-abcdef']), /runs 0 and 1 would share the folder/);
  assert.deepEqual(unique(['a', 'b']), ['a', 'b']);
});
