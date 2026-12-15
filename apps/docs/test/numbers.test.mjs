// Fixed error numbers (data/error-numbers.json): sound, never changed once given, and given to every code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignNumbers, changedNumbers, checkNumbers, readNumbers, reference } from '../scripts/lib/numbers.mjs';
import { readErrors } from '../scripts/lib/catalog.mjs';

const APP = resolve(fileURLToPath(new URL('..', import.meta.url)));
const FILE = join(APP, 'data', 'error-numbers.json');
// a Platform checkout when OOA_PLATFORM_DIR names one, else the small fake one the tests carry (its error list is a cut
// of the Platform's: the first three areas)
const PLATFORM = process.env.OOA_PLATFORM_DIR ? resolve(process.env.OOA_PLATFORM_DIR) : join(APP, 'test', 'fixtures', 'platform');

test('reference: E-<4-digit area>-<3-digit code>', () => {
  assert.equal(reference(121, 1), 'E-0121-001');
  assert.equal(reference(9999, 999), 'E-9999-999');
});

test('assigning: new areas and codes come after the old ones, in name order; nothing is renumbered or reused', () => {
  const before = { format: 'ooa-error-numbers/v1', areas: { RUN: { number: 3, codes: { 'RUN.B': 1, 'RUN.GONE': 2 } } } };
  const errors = [{ area: 'RUN', code: 'RUN.Z' }, { area: 'RUN', code: 'RUN.A' }, { area: 'RUN', code: 'RUN.B' }, { area: 'NEW', code: 'NEW.X' }, { area: 'MID', code: 'MID.Y' }];
  const r = assignNumbers(errors, before);
  assert.deepEqual(r.added, ['E-0003-003 RUN.A', 'E-0003-004 RUN.Z', 'E-0005-001 NEW.X', 'E-0004-001 MID.Y']);
  assert.equal(r.refOf('RUN.B'), 'E-0003-001');
  assert.equal(r.numbers.areas.RUN.codes['RUN.GONE'], 2, 'a code that left keeps its number');
  assert.deepEqual(changedNumbers(before, r.numbers), []);
  assert.deepEqual(before.areas.RUN.codes, { 'RUN.B': 1, 'RUN.GONE': 2 }, 'the old content is not touched');
  assert.deepEqual(assignNumbers(errors, r.numbers).added, [], 'a second run adds nothing');
});

test('checks find repeated numbers and changed ones', () => {
  const bad = { areas: { A: { number: 1, codes: { 'A.X': 1, 'A.Y': 1 } }, B: { number: 1, codes: { 'A.X': 2 } } } };
  assert.equal(checkNumbers(bad).length, 3);
  assert.deepEqual(changedNumbers({ areas: { A: { number: 1, codes: { 'A.X': 1 } } } }, { areas: { A: { number: 2, codes: {} } } }),
    ['area A: 1 became 2', 'A.X: E-0001-001 became nothing']);
});

test('data/error-numbers.json is sound: every number unique and in range', () => {
  const numbers = readNumbers(FILE);
  assert.ok(Object.keys(numbers.areas).length > 100, 'the file holds the product\'s areas');
  assert.deepEqual(checkNumbers(numbers), []);
});

test('data/error-numbers.json: no number given on main has changed', (t) => {
  let main;
  try {
    main = execFileSync('git', ['show', 'origin/main:apps/docs/data/error-numbers.json'], { cwd: APP, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { t.skip('origin/main has no numbers file (or is not fetched)'); return; }
  assert.deepEqual(changedNumbers(JSON.parse(main), readNumbers(FILE)), []);
});

test('every error code of the Platform has a number (OOA_PLATFORM_DIR, else the test fixture)', () => {
  const errors = readErrors(PLATFORM);
  assert.ok(errors.length > 0, `no error codes read from ${PLATFORM}`);
  const r = assignNumbers(errors, readNumbers(FILE));
  assert.deepEqual(r.added, [], 'run npm run generate and commit data/error-numbers.json');
});

test('the numbers file is plain, reviewable JSON (two spaces, a newline at the end)', () => {
  const text = readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(text, `${JSON.stringify(JSON.parse(text), null, 2)}\n`);
});
