// After `docusaurus build`: every Help key the product shows must have a page at <version>/<path> in the build,
// or the build fails. Run: node scripts/check-help.mjs <build dir>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? 'dist');
const { version, keys } = JSON.parse(readFileSync(new URL('../help-keys.json', import.meta.url), 'utf8'));
const missing = [];
for (const [key, path] of Object.entries(keys)) {
  const base = join(dir, version, ...path.split('/'));
  if (!existsSync(`${base}.html`) && !existsSync(join(base, 'index.html'))) missing.push(`${key} -> /${version}/${path}`);
}
const total = Object.keys(keys).length;
if (missing.length) {
  console.error(`${missing.length} of ${total} help addresses have no page:\n  ${missing.slice(0, 50).join('\n  ')}`);
  process.exit(1);
}
// the deploy script links /latest/ to this version (the product's Studio, run on its own, asks for /latest/...)
writeFileSync(join(dir, 'latest-version.txt'), `${version}\n`);
console.log(`All ${total} help addresses of ${version} have a page.`);
