// Fixed error numbers (enterprise batch, 12 Dec 2026): every error code gets a reference E-<area>-<code>, for example
// E-0121-001, that never changes once given. The numbers are kept in data/error-numbers.json (committed). Each area has
// a four-digit number, each code a three-digit number within its area. New areas and new codes are added at the end
// (the next free number, in alphabetical order of what is new); nothing is ever renumbered, and a code that leaves the
// product keeps its number, so it is never given to another code.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export const NUMBERS_FORMAT = 'ooa-error-numbers/v1';

/** "E-0121-001". */
export const reference = (area, code) => `E-${String(area).padStart(4, '0')}-${String(code).padStart(3, '0')}`;

/** The numbers file, or an empty one. */
export function readNumbers(file) {
  if (!existsSync(file)) return { format: NUMBERS_FORMAT, areas: {} };
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (data.format !== NUMBERS_FORMAT) throw new Error(`${file}: unknown format ${data.format}`);
  return data;
}

/**
 * Gives every error ({ area, code }) its number, adding new areas and codes after the ones already there.
 * Returns { numbers (the file's new content), added: ['E-0157-001 NEW.CODE', …], refOf: (code) => 'E-…' }.
 * `numbers` is a new object: what was there before is copied, never changed.
 */
export function assignNumbers(errors, before) {
  const numbers = { format: NUMBERS_FORMAT, note: before.note, areas: {} };
  if (!numbers.note) delete numbers.note;
  for (const [a, v] of Object.entries(before.areas ?? {})) numbers.areas[a] = { number: v.number, codes: { ...v.codes } };
  const added = [];
  let nextArea = Math.max(0, ...Object.values(numbers.areas).map((v) => v.number)) + 1;
  const newAreas = [...new Set(errors.map((e) => e.area))].filter((a) => !numbers.areas[a]).sort();
  for (const a of newAreas) numbers.areas[a] = { number: nextArea++, codes: {} };
  const byArea = new Map();
  for (const e of errors) (byArea.get(e.area) ?? byArea.set(e.area, []).get(e.area)).push(e.code);
  for (const [a, codes] of byArea) {
    const entry = numbers.areas[a];
    let next = Math.max(0, ...Object.values(entry.codes)) + 1;
    for (const c of [...new Set(codes)].filter((x) => !(x in entry.codes)).sort()) {
      if (next > 999) throw new Error(`Area ${a} has more than 999 error codes; the reference has room for three digits`);
      entry.codes[c] = next++;
      added.push(`${reference(entry.number, entry.codes[c])} ${c}`);
    }
  }
  if (nextArea > 10000) throw new Error('More than 9999 error areas; the reference has room for four digits');
  const index = new Map();
  for (const [a, v] of Object.entries(numbers.areas)) for (const [c, n] of Object.entries(v.codes)) index.set(c, reference(v.number, n));
  return { numbers, added, refOf: (code) => index.get(code) };
}

/** Problems with a numbers file: numbers that repeat, or are out of range. [] when it is sound. */
export function checkNumbers(numbers) {
  const problems = [];
  const areaNums = new Map();
  const refs = new Map();
  for (const [a, v] of Object.entries(numbers.areas ?? {})) {
    if (!Number.isInteger(v.number) || v.number < 1 || v.number > 9999) problems.push(`area ${a}: number ${v.number} is not 1-9999`);
    if (areaNums.has(v.number)) problems.push(`areas ${areaNums.get(v.number)} and ${a} share number ${v.number}`);
    areaNums.set(v.number, a);
    const codeNums = new Map();
    for (const [c, n] of Object.entries(v.codes ?? {})) {
      if (!Number.isInteger(n) || n < 1 || n > 999) problems.push(`${c}: number ${n} is not 1-999`);
      if (codeNums.has(n)) problems.push(`${codeNums.get(n)} and ${c} share ${reference(v.number, n)}`);
      codeNums.set(n, c);
      if (refs.has(c)) problems.push(`${c} is in two areas`);
      refs.set(c, a);
    }
  }
  return problems;
}

/** Entries of `before` that `after` lost or changed: [] when every number given before is still the same. */
export function changedNumbers(before, after) {
  const out = [];
  for (const [a, v] of Object.entries(before.areas ?? {})) {
    const now = after.areas?.[a];
    if (!now) { out.push(`area ${a} is gone`); continue; }
    if (now.number !== v.number) out.push(`area ${a}: ${v.number} became ${now.number}`);
    for (const [c, n] of Object.entries(v.codes ?? {})) if (now.codes?.[c] !== n) out.push(`${c}: ${reference(v.number, n)} became ${now.codes?.[c] === undefined ? 'nothing' : reference(now.number, now.codes[c])}`);
  }
  return out;
}

/** Writes the file when it changed (two-space JSON, one line per code, so a review sees each new number). */
export function writeNumbers(file, numbers) {
  const text = `${JSON.stringify(numbers, null, 2)}\n`;
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return false;
  writeFileSync(file, text);
  return true;
}
