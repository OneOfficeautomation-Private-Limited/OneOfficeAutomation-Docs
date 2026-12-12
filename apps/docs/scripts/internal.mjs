// The staff-only section (docs.oneofficeautomation.com/internal/): copies its pages out of a checkout of the private
// Handbook repository into apps/docs/internal/ (gitignored), following the Handbook's internal-docs/sources.json.
// Nothing of it is ever committed here: this repository is public. The deploy fetches the Handbook with a read-only
// key; without that key the section is simply not built. Run:
//   node scripts/internal.mjs --handbook <path to a Handbook checkout> [--out internal]
// Then: docusaurus build --config docusaurus.internal.config.mjs --out-dir dist/internal
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEEP = /\.(md|svg|png|jpe?g)$|^_category_\.json$/i; // pages, pictures, and a folder's name in the side list
/** Words that must never reach a page: if one shows, the build stops (a value may have been pasted by mistake). */
const SECRET_SHAPES = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bsk-[A-Za-z0-9]{32,}\b/,
  /\bxox[abpr]-[A-Za-z0-9-]{20,}\b/,
];

/**
 * Handbook pages are plain notes: a bare address that is only an example (http://host:port) would stop the site's
 * build, so such addresses become code. Everything else is left as written.
 */
export function tidyMarkdown(text) {
  return text.replace(/(^|[^`(<\w])(https?:\/\/[^\s|)<>`'"\]]+)/g, (all, before, url) => {
    try { new URL(url); return all; } catch { return `${before}\`${url}\``; }
  });
}

/** The folders and files to publish, from the Handbook's list. Throws when the list is missing or wrong. */
export function readSources(handbook) {
  const file = path.join(handbook, 'internal-docs', 'sources.json');
  if (!existsSync(file)) throw new Error(`No internal-docs/sources.json in ${handbook}`);
  const list = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(list.sections) || !list.sections.length) throw new Error('sources.json: no sections');
  for (const s of list.sections) {
    const bad = (p) => typeof p !== 'string' || p.includes('..') || path.isAbsolute(p);
    if (bad(s.from) || bad(s.to) || typeof s.label !== 'string') throw new Error(`sources.json: bad section ${JSON.stringify(s)}`);
  }
  return { sections: list.sections, skip: new Set((list.skip ?? []).map((p) => p.replace(/\\/g, '/'))) };
}

function filesUnder(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p)); else if (KEEP.test(e.name)) out.push(p);
  }
  return out;
}

/** Copies the pages; returns the list of files written (relative to out). */
export function copyInternal(handbook, out) {
  const { sections, skip } = readSources(handbook);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const written = [];
  for (const s of sections) {
    const from = path.join(handbook, s.from);
    if (!existsSync(from) || !statSync(from).isDirectory()) throw new Error(`sources.json: ${s.from} is not a folder of the Handbook`);
    const to = path.join(out, s.to);
    for (const f of filesUnder(from)) {
      const rel = path.relative(handbook, f).replace(/\\/g, '/');
      if (skip.has(rel)) continue;
      const target = path.join(to, path.relative(from, f));
      if (/\.md$/i.test(f)) {
        const text = readFileSync(f, 'utf8');
        const hit = SECRET_SHAPES.find((re) => re.test(text));
        if (hit) throw new Error(`${rel} looks like it holds a secret value (${hit}); remove it from the Handbook and rotate it`);
      }
      mkdirSync(path.dirname(target), { recursive: true });
      if (/\.md$/i.test(f)) writeFileSync(target, tidyMarkdown(readFileSync(f, 'utf8')));
      else cpSync(f, target);
      written.push(path.relative(out, target).replace(/\\/g, '/'));
    }
    // the section's name and place in the side list (the overview section is the top level itself)
    // a section without its own README/index page gets a generated list of its pages at /internal/<section>/
    if (s.to !== '.') {
      const hasIndex = ['README.md', 'index.md'].some((n) => existsSync(path.join(to, n)));
      const category = { label: s.label, position: s.position ?? 99, ...(hasIndex ? {} : { link: { type: 'generated-index', slug: `/${s.to}/` } }) };
      writeFileSync(path.join(to, '_category_.json'), JSON.stringify(category, null, 2));
    }
  }
  return written;
}

/** The rail's tree for the internal site: one entry per section, in the order of sources.json. */
export function internalTree(handbook) {
  const { sections } = readSources(handbook);
  return sections.map((s) => ({ label: s.label, to: s.to === '.' ? '/internal/' : `/internal/${s.to}/`, match: s.to === '.' ? [] : [s.to] }));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const handbook = arg('--handbook');
  if (!handbook) { console.error('Usage: node scripts/internal.mjs --handbook <path> [--out internal]'); process.exit(2); }
  const out = path.resolve(APP, arg('--out') ?? 'internal');
  const files = copyInternal(path.resolve(handbook), out);
  writeFileSync(path.join(APP, 'internal-tree.json'), JSON.stringify(internalTree(path.resolve(handbook)), null, 2));
  console.log(`Internal section: ${files.length} files copied to ${path.relative(process.cwd(), out) || out}`);
}
