// The shared frame on the docs site (src/theme/Navbar, docusaurus.config.mjs, scripts/sync-brand.mjs) and, after
// `npm run build`, in the built pages (dist/, or DOCS_DIST): in the frame, More sites is the only place that links to
// another portal (a page's own text may: the portal guides).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICON, SITES } from '../../../packages/portal-frame/frame.mjs';
import { frameDocsCss } from '../scripts/sync-brand.mjs';

const APP = resolve(fileURLToPath(new URL('..', import.meta.url)));
const FRAME_CSS = join(APP, '..', '..', 'packages', 'portal-frame', 'frame.css');
// another portal (docs. is this site itself: its canonical and og:url addresses)
const PORTAL = /https?:\/\/(?:downloads|support|store|partners|licen[cs]es)\.oneofficeautomation\.com/g;

test('fold and full screen: the frame\'s own rules, on html[data-rail]', () => {
  const css = frameDocsCss(readFileSync(FRAME_CSS, 'utf8'));
  assert.match(css, /html\[data-rail="folded"\] \.of-rail \{[^}]*width: 60px/);
  assert.match(css, /html\[data-rail="hidden"\] \.of-rail \{ display: none; \}/);
  assert.match(css, /html\[data-rail="hidden"\] \.of-show-menu/);
  assert.doesNotMatch(css, /\.ooa-frame/);
  assert.throws(() => frameDocsCss('.of-rail {}'));
  const rail = readFileSync(join(APP, 'static', 'frame-rail.js'), 'utf8');
  assert.match(rail, /ooa_rail=\(open\|folded\|hidden\)/);
  const custom = readFileSync(join(APP, 'src', 'custom.css'), 'utf8');
  assert.match(custom, /html\[data-rail="folded"\] #__docusaurus \{ grid-template-columns: 60px/);
  // the menu's width: dragged, kept in ooa_rail_w, set before the page is drawn
  assert.match(custom, /html #__docusaurus \{ display: grid; grid-template-columns: var\(--of-rail-w, 252px\)/);
  assert.match(rail, /ooa_rail_w=/);
  assert.match(rail, /--of-rail-w/);
  assert.match(custom, /html\[data-rail="hidden"\] #__docusaurus \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});

test('the Navbar names no other portal: More sites comes from sites.mjs, words from text/<lang>.json', () => {
  const src = readFileSync(join(APP, 'src', 'theme', 'Navbar', 'index.js'), 'utf8');
  assert.deepEqual(src.match(PORTAL) ?? [], []);
  for (const u of src.match(/https?:\/\/[^'"`\s)]+/g) ?? []) assert.match(u, /^https:\/\/oneofficeautomation\.com\/(privacy|terms|account)$/, u);
  assert.match(src, /frame\.sites/);
  for (const cls of ['of-portal-row', 'of-pop of-sites', 'of-pop of-lang', 'of-full-label', 'of-edge', 'of-resize', 'of-show-menu', 'of-label']) assert.ok(src.includes(cls), cls);
  assert.ok(!src.includes('of-fold'), 'one fold button, on the rail edge: no Fold menu entry at the bottom');
  assert.match(src, /role="separator"/);
  for (const key of src.match(/t\('([a-z]+\.[A-Za-z]+)'/g) ?? []) {
    const k = key.slice(3, -1);
    assert.ok(k in JSON.parse(readFileSync(join(APP, '..', '..', 'packages', 'portal-frame', 'text', 'en.json'), 'utf8')), k);
  }
});

test('the tree\'s icons are icons of the frame', () => {
  const config = readFileSync(join(APP, 'docusaurus.config.mjs'), 'utf8');
  const icons = [...config.matchAll(/icon: '([a-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual(icons, ['book', 'server', 'code', 'alert', 'grid']);
  // the categories bring their own icons (src/components/DocsPrefs), one for each in data/categories.json
  const cats = JSON.parse(readFileSync(join(APP, 'data', 'categories.json'), 'utf8')).categories;
  const prefs = readFileSync(join(APP, 'src', 'components', 'DocsPrefs', 'index.js'), 'utf8');
  for (const c of cats) assert.match(prefs, new RegExp(`\\b${c.icon}: <>`), c.icon);
  for (const i of [...icons, 'home', 'sites', 'globe', 'fold', 'unfold', 'full', 'unfull', 'check', 'ext']) assert.ok(ICON[i], i);
  assert.equal(SITES.length, 6);
});

// ---------- the built site ----------
const DIST = process.env.DOCS_DIST ? resolve(process.env.DOCS_DIST) : join(APP, 'dist');
const built = existsSync(join(DIST, 'index.html'));
function htmlFiles(dir, out = [], limit = 400) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (out.length >= limit) break;
    if (e.isDirectory()) htmlFiles(join(dir, e.name), out, limit);
    else if (e.name.endsWith('.html')) out.push(join(dir, e.name));
  }
  return out;
}
const version = () => readdirSync(DIST).find((d) => /^\d+\.\d+/.test(d));
const page = (p) => readFileSync(join(DIST, version(), `${p}.html`), 'utf8');

test('built pages: in the frame, links to other portals only in More sites; every page has the frame', { skip: !built && 'not built (npm run build)' }, () => {
  const files = htmlFiles(join(DIST, version()));
  assert.ok(files.length > 50);
  for (const f of files) {
    const h = readFileSync(f, 'utf8');
    assert.match(h, /class="of-pop of-sites"/, f);
    const sites = h.match(/<details class="of-pop of-sites">[\s\S]*?<\/details>/)[0];
    // the page's own text may name a portal (the OneOfficeAutomation Portals guides, the licence steps); the menu, the
    // strip and the footer link to one only through More sites
    const frame = h.replace(sites, '').replace(/<main[\s\S]*<\/main>/, '');
    assert.deepEqual((frame.match(PORTAL) ?? []), [], f);
    assert.equal((sites.match(/role="menuitem"/g) ?? []).length, 7, f);
    assert.match(h, /<script src="\/frame-rail\.js"><\/script>/, f);
  }
});

test('built pages: More sites, icons, the fold button and the resize line, Full screen, Language', { skip: !built && 'not built (npm run build)' }, () => {
  const h = page('errors');
  const sites = h.match(/<details class="of-pop of-sites">[\s\S]*?<\/details>/)[0];
  assert.match(sites, /aria-current="page"[^>]*>Docs<svg/);
  for (const s of SITES.filter((x) => x.key !== 'docs')) assert.match(sites, new RegExp(`href="${s.href.replace(/\./g, '\.')}" target="_blank" rel="noopener"`));
  assert.match(sites, /href="https:\/\/oneofficeautomation\.com\/" target="_blank"/);
  assert.match(h, /title="Error codes" aria-current="page" href="\/[^"]+\/errors"><svg[^>]*><circle cx="12" cy="12" r="9"><\/circle><path d="M12 7v6M12 16v1"><\/path><\/svg><span class="of-label">Error codes<\/span>/);
  assert.doesNotMatch(h, /of-fold/);
  assert.match(h, /class="of-resize" role="separator" aria-orientation="vertical" tabindex="0" aria-controls="of-rail" aria-valuemin="180" aria-valuemax="400" aria-valuenow="252" aria-label="Menu width"/);
  assert.match(h, /class="of-full" aria-pressed="false"><svg[^>]*>.*?<\/svg><span class="of-full-label">Full screen<\/span>/);
  assert.match(h, /class="of-edge" aria-pressed="false" aria-label="Fold menu"/);
  assert.match(h, /<footer class="of-footer">[\s\S]*?>Privacy<[\s\S]*?>Terms<\/a>/);
  assert.match(h, /class="of-show-menu"><svg[^>]*>.*?<\/svg><span>Show menu<\/span>/);
  assert.match(h, /<details class="of-pop of-lang">[\s\S]*?role="menuitemradio" aria-checked="true"[^>]*lang="en" data-lang="en">English/);
});

test('built pages: the error list shows the first page in the page kit\'s look', { skip: !built && 'not built (npm run build)' }, () => {
  const h = page('errors');
  for (const cls of ['ok-page-kit', 'ok-head', 'ok-badge', 'ok-filters', 'ok-find', 'ok-select', 'ok-status', 'ok-groups', 'ok-table', 'ok-pager']) assert.ok(h.includes(cls), cls);
  assert.match(h, /Showing 1–25 of [\d,]+/);
  assert.equal((h.match(/<td class="ok-num">/g) ?? []).length, 25);
  assert.match(h, /<td class="ok-mono">E-0001-001<\/td>/);
  assert.match(h, /<th scope="col" class="ok-w-6">No\.<\/th><th scope="col" class="ok-w-14">Reference<\/th>/);
  const detail = page('errors/a2a-both');
  assert.match(detail, /<dt>Reference<\/dt><dd class="ok-mono">E-0001-002<\/dd>/);
  assert.match(detail, /pagination-nav__link--prev[^>]*href="\/[^"]+\/errors\/a2a-bad-answer"|href="\/[^"]+\/errors\/a2a-bad-answer"[^>]*pagination-nav__link--prev/);
  for (const p of ['commands', 'pages']) assert.match(page(p), /class="ok-page-kit ok-in-docs"[\s\S]*Showing 1–25 of/);
});
