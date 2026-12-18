// The suites' list and the count of their checks (suites.mjs), read by all.mjs and visual record; the step filter of
// book.mjs and draw.mjs (steps.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { SUITES, tally } from './suites.mjs';
import { parseOnly, runSteps, wantedBy } from './steps.mjs';

it('lists every suite file of the folder, once', () => {
  const files = fs
    .readdirSync(import.meta.dirname)
    .filter(f => fs.existsSync(path.join(import.meta.dirname, f.replace(/\.mjs$/, ''))) && f.endsWith('.mjs'));
  // a suite is a file next to the folder of its steps (holdem.mjs shares cards/)
  for (const s of SUITES) assert.ok(fs.existsSync(path.join(import.meta.dirname, `${s}.mjs`)), s);
  for (const f of files) assert.ok(SUITES.includes(f.replace(/\.mjs$/, '')), `${f}: a suite missing from SUITES`);
  assert.equal(new Set(SUITES).size, SUITES.length);
});

it('counts the checks a suite printed: the lines starting with ✓ or ✗', () => {
  const text = '✓ premier\n✗ second\n  ✓ indented: not a check\nrien ✓\n✓ troisième\n';
  assert.deepEqual(tally(text), { passed: 2, failed: 1 });
  assert.deepEqual(tally(''), { passed: 0, failed: 0 });
});

const NAMES = ['first', 'second', 'third'];

it('reads the step filter: none without --only, the steps asked for in the suite’s order', () => {
  assert.equal(parseOnly([], NAMES), null);
  assert.deepEqual(parseOnly(['--only', 'third,first'], NAMES), ['first', 'third']);
  assert.deepEqual(parseOnly(['--only=second'], NAMES), ['second']);
  assert.deepEqual(parseOnly(['--only', 'third', '--only', ' second , third'], NAMES), ['second', 'third']);
});

it('refuses an unknown step at once, saying the valid ones, and a flag without a step or another argument', () => {
  assert.throws(
    () => parseOnly(['--only', 'first,fourth'], NAMES),
    /unknown step\(s\): fourth — the steps: first, second, third/,
  );
  assert.throws(() => parseOnly(['--only'], NAMES), /--only without a step — the steps: first, second, third/);
  assert.throws(() => parseOnly(['--only='], NAMES), /without a step/);
  assert.throws(() => parseOnly(['--bail'], NAMES), /unknown argument « --bail »/);
});

it('lists the setups the steps use, through the setups they use', () => {
  const setups = { room: {}, lea: { needs: ['room'] }, books: { needs: ['lea'] }, hugo: { needs: ['room'] } };
  assert.deepEqual([...wantedBy([{ needs: ['books'] }, { name: 'lab' }], setups)].sort(), ['books', 'lea', 'room']);
  assert.throws(() => wantedBy([{ needs: ['nothing'] }], setups), /« nothing », which no setup builds/);
});

it('runs the steps asked for after their setup, each setup built once, none a step already made', async () => {
  const built = [],
    ran = [];
  const setups = {
    room: { build: () => built.push('room') && 'key' },
    lea: { needs: ['room'], build: ({ room, wanted }) => built.push('lea') && { room, hugo: wanted.has('hugo') } },
    hugo: { needs: ['lea'], build: () => built.push('hugo') && 'hugo' },
    books: { needs: ['lea'], build: () => built.push('books (seeded)') && 'seeded' },
  };
  const steps = [
    { name: 'make', needs: ['lea'], makes: ['books'], run: () => ran.push('make') && 'made' },
    { name: 'use', needs: ['books', 'lea'], run: ({ books, lea }) => ran.push(`use ${books} ${lea.room}`) },
    { name: 'publish', needs: ['hugo'], run: () => ran.push('publish') },
  ];
  const quiet = console.log;
  console.log = () => {};
  try {
    const all = await runSteps(steps, setups, []);
    assert.deepEqual(ran, ['make', 'use made key', 'publish']);
    assert.deepEqual(built, ['room', 'lea', 'hugo']);
    assert.equal(all.lea.hugo, true);
    ran.length = built.length = 0;
    const one = await runSteps(steps, setups, ['--only', 'use']);
    assert.deepEqual(ran, ['use seeded key']);
    assert.deepEqual(built, ['room', 'lea', 'books (seeded)']);
    assert.equal(one.lea.hugo, false);
  } finally {
    console.log = quiet;
  }
});
