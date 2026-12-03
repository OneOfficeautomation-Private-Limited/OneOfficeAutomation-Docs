// Puts the portals' shared look (packages/brand) into the docs site before every build and start:
//   static/brand/          logo, favicon, fonts (served by the site itself: the docs CSP allows only 'self')
//   src/brand-tokens.css   the colour and size tokens (:root) and the font faces of packages/brand/brand.css
// Both are made here, never edited by hand, and not committed (see .gitignore): packages/brand stays the one source.
// The rest of brand.css (header, hero, cards, tables...) is not loaded as it is: its element and class rules (.row,
// .hero, .card, .badge, table, h1...) would fight Docusaurus' own; src/custom.css maps the same look onto Docusaurus.
//   node scripts/sync-brand.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = resolve(APP, '..', '..', 'packages', 'brand');

/** The @font-face rules and the first :root block of brand.css, with the font addresses made absolute (/brand/fonts/). */
export function brandTokens(css) {
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  const root = css.match(/:root\s*\{[^}]*\}/);
  if (!faces.length || !root) throw new Error('brand.css: no @font-face or :root block found');
  const fixed = faces.map((f) => f.replace(/url\("?(?:\.\/)?brand\/fonts\/([^")]+)"?\)/g, 'url("/brand/fonts/$1")'));
  return `/* Made by scripts/sync-brand.mjs from packages/brand/brand.css. Do not edit; change packages/brand instead. */\n${fixed.join('\n')}\n\n${root[0]}\n`;
}

export function syncBrand({ brandDir = BRAND, appDir = APP } = {}) {
  if (!existsSync(join(brandDir, 'brand.css'))) throw new Error(`No brand.css in ${brandDir}`);
  const staticBrand = join(appDir, 'static', 'brand');
  rmSync(staticBrand, { recursive: true, force: true });
  mkdirSync(staticBrand, { recursive: true });
  cpSync(join(brandDir, 'brand'), staticBrand, { recursive: true });
  writeFileSync(join(appDir, 'src', 'brand-tokens.css'), brandTokens(readFileSync(join(brandDir, 'brand.css'), 'utf8')));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  syncBrand();
  console.log('Brand: static/brand and src/brand-tokens.css made from packages/brand.');
}
