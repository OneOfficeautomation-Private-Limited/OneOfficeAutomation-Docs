// Reads the Platform's generated references: docs/reference/action-catalog.jsonl (every command) and
// docs/reference/error-codes.md (every error code). Both are generated from the product's code, so the docs follow it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function readCommands(platformDir) {
  const lines = readFileSync(join(platformDir, 'docs', 'reference', 'action-catalog.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean);
  const head = JSON.parse(lines[0]);
  if (head.format !== 'ooa-action-catalog/v1') throw new Error(`Unknown action catalogue format: ${head.format}`);
  const rows = lines.slice(1).map((l) => JSON.parse(l));
  if (rows.length !== head.entries) throw new Error(`Action catalogue says ${head.entries} entries but has ${rows.length}`);
  return rows;
}

/** Splits a Markdown table row on cell bars, keeping bars inside `code`. */
function cells(row) {
  const out = [];
  let cur = '';
  let inCode = false;
  for (let i = 1; i < row.length - 1; i++) {
    const c = row[i];
    if (c === '`') inCode = !inCode;
    if (c === '\\' && row[i + 1] === '|') { cur += '|'; i++; continue; }
    if (c === '|' && !inCode) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  out.push(cur.trim());
  return out;
}

export function readErrors(platformDir) {
  const md = readFileSync(join(platformDir, 'docs', 'reference', 'error-codes.md'), 'utf8');
  const out = [];
  let area = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^## ([A-Z0-9_]+)\s*$/);
    if (h) { area = h[1]; continue; }
    if (!area || !line.startsWith('| `')) continue;
    const [code, means, todo, where] = cells(line);
    const split = (s) => (s ?? '').split(/<br\s*\/?>/i).map((x) => x.trim()).filter((x) => x && x !== '…');
    out.push({ area, code: code.replace(/`/g, ''), means: split(means), todo: split(todo), where: (where ?? '').replace(/`/g, '') });
  }
  const m = md.match(/(\d+) codes in (\d+) areas/);
  if (m && Number(m[1]) !== out.length) throw new Error(`error-codes.md says ${m[1]} codes but ${out.length} were read`);
  return out;
}
