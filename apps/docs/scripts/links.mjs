// After the build (and check-help.mjs): the product's Help link service at /go. Writes <build>/go.html (the page,
// links/go.html; also as go/index.html), and <build>/go/ with go.js, go.css, the lookup (links/resolve.mjs as resolve.js) and links.json: every Help key's docs
// page from help-keys.json, then links/links.json on top (videos, moved pages, pages not ready, names).
// A wrong entry in links/links.json fails the build, so a typo never reaches the site.
// Run: node scripts/links.mjs <build dir>
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('..', import.meta.url));
const KEY = /^[a-z]+:[A-Za-z0-9._\-/]{1,200}$/;
const HTTPS = /^https:\/\/[^\s"'<>\\]+$/;
const PATH = /^[A-Za-z0-9._\-/]+(#[A-Za-z0-9._\-]+)?$/;
const SECTIONS = new Set(['_about', 'videos', 'docs', 'comingSoon', 'names']);

/** The table /go/ reads, or the list of what is wrong in links.json. */
export function buildTable(helpKeys, links) {
  const errors = [];
  for (const s of Object.keys(links)) if (!SECTIONS.has(s)) errors.push(`unknown section "${s}" (allowed: ${[...SECTIONS].join(', ')})`);
  const map = (section, ok, what) => {
    const out = {};
    const v = links[section] ?? {};
    if (typeof v !== 'object' || Array.isArray(v)) { errors.push(`"${section}" must be an object`); return out; }
    for (const [k, to] of Object.entries(v)) {
      if (!KEY.test(k)) errors.push(`${section}: "${k}" is not a key (like page:devices or command:excel.open-workbook)`);
      else if (typeof to !== 'string' || !ok(to)) errors.push(`${section}: "${k}" must be ${what}`);
      else out[k] = to;
    }
    return out;
  };
  const videos = map('videos', (u) => HTTPS.test(u), 'an https address');
  const docs = map('docs', (u) => HTTPS.test(u) || (PATH.test(u) && !u.split('/').includes('..')), 'a docs path (pages/devices) or an https address');
  const names = map('names', (n) => n.trim().length > 0 && n.length <= 80, 'a name of 1 to 80 characters');
  const comingSoon = links.comingSoon ?? [];
  if (!Array.isArray(comingSoon)) errors.push('"comingSoon" must be a list of keys');
  else for (const k of comingSoon) if (typeof k !== 'string' || !KEY.test(k)) errors.push(`comingSoon: "${k}" is not a key`);
  return {
    errors,
    table: { version: helpKeys.version, docs: { ...helpKeys.keys, ...docs }, videos, comingSoon: Array.isArray(comingSoon) ? comingSoon : [], names },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] ?? 'dist');
  const helpKeys = JSON.parse(readFileSync(join(HERE, 'help-keys.json'), 'utf8'));
  const links = JSON.parse(readFileSync(join(HERE, 'links', 'links.json'), 'utf8'));
  const { errors, table } = buildTable(helpKeys, links);
  if (errors.length) {
    console.error(`links/links.json has ${errors.length} mistake(s):\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  const go = join(dir, 'go');
  mkdirSync(go, { recursive: true });
  // the page is /go (go.html: every static host serves it, with the query kept); /go/ (go/index.html) is the same page
  copyFileSync(join(HERE, 'links', 'go.html'), join(dir, 'go.html'));
  copyFileSync(join(HERE, 'links', 'go.html'), join(go, 'index.html'));
  copyFileSync(join(HERE, 'links', 'go.js'), join(go, 'go.js'));
  copyFileSync(join(HERE, 'links', 'go.css'), join(go, 'go.css'));
  copyFileSync(join(HERE, 'links', 'resolve.mjs'), join(go, 'resolve.js'));
  writeFileSync(join(go, 'links.json'), JSON.stringify(table));
  console.log(`/go: ${Object.keys(table.docs).length} docs links, ${Object.keys(table.videos).length} videos, ${table.comingSoon.length} coming soon.`);
}
