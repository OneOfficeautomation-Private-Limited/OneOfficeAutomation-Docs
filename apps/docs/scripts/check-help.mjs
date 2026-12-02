// After `docusaurus build`: every Help key the product shows must have a page at <version>/<path> in the build,
// or the build fails. Run: node scripts/check-help.mjs <build dir>
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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
// Docusaurus writes the version's home page as <version>.html beside the folder; /latest/ is a link to the folder,
// so the home page is also put inside it (its links are absolute, so the copy works there)
if (existsSync(join(dir, `${version}.html`)) && !existsSync(join(dir, version, 'index.html'))) {
  copyFileSync(join(dir, `${version}.html`), join(dir, version, 'index.html'));
}
// the site's root: nginx already sends / to /latest/; this page does the same if it is ever served, and the deploy
// script only switches to a release that has an index.html at its top
writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8">'
  + '<meta http-equiv="refresh" content="0; url=/latest/"><title>ONEOFFICEAUTOMATION docs</title></head>'
  + '<body><a href="/latest/">Open the docs</a></body></html>\n');

// a small list of pages (title, address, description) that the support portal uses to suggest articles
const pages = [];
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
const walk = (d, rel) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) { walk(join(d, e.name), `${rel}${e.name}/`); continue; }
    if (!e.name.endsWith('.html') || e.name === '404.html') continue;
    const h = readFileSync(join(d, e.name), 'utf8');
    const t = h.match(/<title[^>]*>([^<]*)<\/title>/)?.[1];
    if (!t) continue;
    const desc = h.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    const u = `/${version}/${rel}${e.name === 'index.html' ? '' : e.name.replace(/\.html$/, '')}`;
    pages.push({ t: unesc(t.replace(/ \| [^|]*$/, '')), u, d: unesc(desc).slice(0, 200) });
  }
};
walk(join(dir, version), '');
writeFileSync(join(dir, version, 'pages.json'), JSON.stringify(pages));
console.log(`All ${total} help addresses of ${version} have a page; ${pages.length} pages listed in pages.json.`);
