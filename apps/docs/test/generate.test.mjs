import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commandKey, helpPath } from '../scripts/lib/helpkeys.mjs';
import { headingId, mdText, rewriteLinks } from '../scripts/generate.mjs';
import { generate, releaseOf } from '../scripts/generate.mjs';
import { pngHeader } from './helpers/png.mjs';

test('help addresses match the product (cases from platform/ui/src/shell/helpCatalogue.test.ts)', () => {
  assert.equal(helpPath('page:activity'), 'pages/activity');
  assert.equal(helpPath('command:excel.open-workbook'), 'commands/excel/open-workbook');
  assert.equal(helpPath('error:RUN.INPUT_MISSING'), 'errors/run-input-missing');
  assert.equal(commandKey('excel/openWorkbook'), 'command:excel.open-workbook');
  assert.equal(helpPath(commandKey('ooa.active_directory/add_to_group')), 'commands/ooa/active-directory/add-to-group');
  assert.equal(helpPath('docs:overview'), 'docss/overview');
  assert.equal(helpPath('item:TaskBot'), 'items/taskbot');
});

test('a development version is published as its release', () => {
  assert.equal(releaseOf('1.0.0-dev'), '1.0.0');
  assert.equal(releaseOf('1.1.0-rc.1'), '1.1.0');
  assert.equal(releaseOf('1.0.0'), '1.0.0');
});

test('text is safe for Markdown', () => {
  assert.equal(mdText('<script>&'), '&lt;script&gt;&amp;');
  assert.equal(mdText('HH:mm and 10:30'), 'HH\\:mm and 10:30');
});

test('heading ids follow Docusaurus', () => {
  assert.equal(headingId('2. Agent Activity: what is running'), '2-agent-activity-what-is-running');
  assert.equal(headingId('Use `ooa run`'), 'use-ooa-run');
});

test('links: included guides stay relative, others go to the Platform repo on GitHub', () => {
  const byRel = new Map([['infrastructure/02-installation-windows.md', { outRel: 'infrastructure/02-installation-windows.md' }]]);
  const md = '[a](../infrastructure/02-installation-windows.md#msi) [b](../functional/README.md) [c](https://x.org) [d](#here)';
  const out = rewriteLinks(md, 'user-guide/01-getting-started.md', 'user-guide/01-getting-started.md', byRel, 'v0.2.0');
  assert.match(out, /\[a\]\(\.\.\/infrastructure\/02-installation-windows\.md#msi\)/);
  assert.match(out, /\[b\]\(https:\/\/github\.com\/OneOfficeautomation-Private-Limited\/OneOfficeAutomation-Platform\/blob\/v0\.2\.0\/docs\/functional\/README\.md\)/);
  assert.match(out, /\[c\]\(https:\/\/x\.org\)/);
  assert.match(out, /\[d\]\(#here\)/);
});

function fakePlatform() {
  const d = mkdtempSync(join(tmpdir(), 'ooa-plat-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('platform/build.gradle.kts', 'version = "9.9.9"\n');
  w('platform/ui/src/shell/menu.ts', `const KERNEL_SECTIONS = [{ id: "run", label: "Run", color: "#000", icon: "play", pages: [
    { id: "activity", label: "Agent Activity", perm: "runs.view" }] }];
    const MENU_GROUPS = [{ id: "g-activity", label: "Agent Activity", icon: "pulse", section: "run", pages: ["activity"] }];`);
  w('platform/ui/src/shell/PageIntro.tsx', 'export const PAGE_INTROS = { "page:activity": "What is running <now>." };');
  w('platform/ui/src/console/Settings.tsx', 'const SECTIONS = [{ id: "general", title: "General" }];');
  w('platform/ui/src/studio/itemTypes.ts', '[{ kind: "TaskBot", name: "Agent", description: "Steps", icon: "bolt" }]');
  w('platform/ui/src/console/X.tsx', '<HelpLinks k="dialog:run" /> <x k={"studio:agents-" + t} />');
  w('docs/user-guide/00-README.md', '# User guide\n\nSee [start](01-getting-started.md).\n');
  w('docs/user-guide/01-getting-started.md', '# Getting started\n\n## Agent Activity at a glance\n\nText with {braces} and <b>.\n');
  w('docs/infrastructure/README.md', '# Install\n');
  w('docs/reference/cli.md', '# ooa\n');
  w('docs/reference/action-catalog.jsonl', [
    JSON.stringify({ format: 'ooa-action-catalog/v1', entries: 1 }),
    JSON.stringify({ id: 'ooa.excel/open_workbook', name: 'Open workbook', description: 'Opens | a file', kind: 'action', toolkit: 'Excel', toolkit_id: 'ooa.excel',
      inputs: [{ name: 'path', label: 'File', type: 'String', required: true, description: 'Where' }], outputs: [] }),
  ].join('\n'));
  w('docs/reference/error-codes.md', '1 codes in 1 areas.\n\n## RUN\n\n| Code | What it means | What to do | Where |\n|---|---|---|---|\n| `RUN.INPUT_MISSING` | Input \'…\' missing<br>Other | Give it. | runner |\n');
  return d;
}

test('generate: a page for every help key, sidebars and the key list', () => {
  const plat = fakePlatform();
  const out = mkdtempSync(join(tmpdir(), 'ooa-docs-'));
  try {
    const r = generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json'), categoriesFile: join(plat, 'none') });
    assert.equal(r.version, '9.9.9');
    for (const p of ['pages/activity', 'dialogs/run', 'settings/general', 'items/taskbot', 'commands/ooa/excel/open-workbook', 'errors/run-input-missing', 'errors/areas/run', 'user-guide/index', 'user-guide/01-getting-started'])
      assert.ok(existsSync(join(out, `${p}.md`)), p);
    assert.ok(!existsSync(join(out, 'studios/agents.md')), 'a key prefix is not a page');
    assert.ok(existsSync(join(out, 'index.mdx')), 'the home page');
    const page = readFileSync(join(out, 'pages/activity.md'), 'utf8');
    assert.match(page, /What is running &lt;now&gt;\./);
    assert.match(page, /Run &gt; Agent Activity/);
    assert.match(page, /\(\.\.\/user-guide\/01-getting-started\.md#agent-activity-at-a-glance\)/);
    assert.match(page, /^slug: "\/pages\/activity"$/m);
    const cmd = readFileSync(join(out, 'commands/ooa/excel/open-workbook.md'), 'utf8');
    assert.match(cmd, /\n\nOpens \| a file\n/);
    assert.match(cmd, /\[Excel\]\(index\.md\)/);
    const err = readFileSync(join(out, 'errors/run-input-missing.md'), 'utf8');
    assert.match(err, /- Input '…' missing\n- Other/);
  } finally { rmSync(plat, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('generate: screenshots where the files are, nothing where they are not; the home page', () => {
  const plat = fakePlatform();
  const out = mkdtempSync(join(tmpdir(), 'ooa-docs-'));
  const shots = mkdtempSync(join(tmpdir(), 'ooa-shots-'));
  try {
    writeFileSync(join(shots, 'page-activity.png'), pngHeader(1440, 900));
    writeFileSync(join(shots, 'console-overview.png'), pngHeader(1440, 900));
    writeFileSync(join(shots, 'map.json'), JSON.stringify({
      pages: { 'dialog:run': 'runs', 'settings:general': 'console-overview' },
      chapters: [
        { file: 'user-guide/01-getting-started.md', after: 'Agent Activity at a glance', shot: 'console-overview', caption: 'The console.' },
        { file: 'user-guide/01-getting-started.md', after: 'Agent Activity at a glance', shot: 'runs', caption: 'Missing picture.' },
        { file: 'user-guide/01-getting-started.md', after: 'No such heading', shot: 'console-overview', caption: 'x' },
      ],
    }));
    const r = generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json'), shotsDir: shots, shotMap: join(shots, 'map.json'), categoriesFile: join(plat, 'none') });
    const page = readFileSync(join(out, 'pages/activity.md'), 'utf8');
    // right after the intro paragraph, before "In the menu"
    assert.match(page, /What is running &lt;now&gt;\.\n\n<figure class="shot">.*<img src="\/img\/shots\/page-activity\.png" alt="Agent Activity" width="1440" height="900" loading="lazy".*<\/figure>\n\nIn the menu/);
    assert.ok(!readFileSync(join(out, 'dialogs/run.md'), 'utf8').includes('<figure'), 'runs.png is missing: no picture');
    const guide = readFileSync(join(out, 'user-guide/01-getting-started.md'), 'utf8');
    assert.equal((guide.match(/<figure/g) ?? []).length, 1);
    assert.match(guide, /## Agent Activity at a glance\n\nText with \{braces\} and <b>\.\n\n<figure class="shot">.*console-overview\.png.*The console\./);
    assert.deepEqual(r.warnings, ['shots.json: no heading "No such heading" in user-guide/01-getting-started.md']);
    assert.equal(r.shots.length, 2);
    const home = readFileSync(join(out, 'index.mdx'), 'utf8');
    assert.match(home, /^displayed_sidebar: null$/m);
    assert.match(home, /import DocsHome from '@site\/src\/components\/DocsHome';/);
    const data = JSON.parse(home.match(/<DocsHome data=\{(.*)\} \/>/)[1]);
    // the categories and paths only: search is in the strip, Reference in the menu
    assert.deepEqual(Object.keys(data).sort(), ['categories', 'lead', 'paths', 'stats', 'version']);
    assert.ok(data.stats.some((x) => /agent commands$/.test(x)));
    const cmd = readFileSync(join(out, 'commands/ooa/excel/open-workbook.md'), 'utf8');
    assert.match(cmd, /<div class="doc-summary">\n\n\*\*Command\*\* in the \[Excel\]\(index\.md\) toolkit · id `ooa\.excel\/open_workbook` · 1 input \(1 required\), no outputs\n\n<\/div>/);
  } finally { for (const d of [plat, out, shots]) rmSync(d, { recursive: true, force: true }); }
});

test('generate: no screenshots folder at all still builds every page; no dates without git history', () => {
  const plat = fakePlatform();
  const out = mkdtempSync(join(tmpdir(), 'ooa-docs-'));
  try {
    const r = generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json'), shotsDir: join(plat, 'no-shots'), shotMap: join(plat, 'no-map.json'), categoriesFile: join(plat, 'none') });
    assert.equal(r.shots.length, 0);
    assert.equal(r.lastUpdate, false);
    assert.equal(JSON.parse(readFileSync(join(out, 'help-keys.json'), 'utf8')).lastUpdate, false);
    assert.ok(!readFileSync(join(out, 'pages/activity.md'), 'utf8').includes('last_update'));
    const data = JSON.parse(readFileSync(join(out, 'index.mdx'), 'utf8').match(/<DocsHome data=\{(.*)\} \/>/)[1]);
    assert.deepEqual(data.categories, []);
  } finally { rmSync(plat, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('generate: error references, prev/next within the area, and the three list pages (look A)', () => {
  const plat = fakePlatform();
  const out = mkdtempSync(join(tmpdir(), 'ooa-docs-'));
  const numbersFile = join(plat, 'numbers.json');
  try {
    // an earlier numbers file: RUN is area 7 and RUN.INPUT_MISSING its code 4; a new code and a new area come after them
    writeFileSync(numbersFile, JSON.stringify({ format: 'ooa-error-numbers/v1', areas: { RUN: { number: 7, codes: { 'RUN.INPUT_MISSING': 4 } } } }));
    writeFileSync(join(plat, 'docs/reference/error-codes.md'), '3 codes in 2 areas.\n\n## AAA\n\n| Code | What it means | What to do | Where |\n|---|---|---|---|\n'
      + '| `AAA.ONE` | First | Fix. | cli |\n\n## RUN\n\n| Code | What it means | What to do | Where |\n|---|---|---|---|\n'
      + '| `RUN.INPUT_MISSING` | Missing | Give it. | runner |\n| `RUN.BAD` | Bad | Fix. | runner |\n');
    const r = generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile, shotsDir: join(plat, 'x'), shotMap: join(plat, 'x.json'), categoriesFile: join(plat, 'none') });
    assert.deepEqual(r.newNumbers, ['E-0008-001 AAA.ONE', 'E-0007-005 RUN.BAD']);
    const numbers = JSON.parse(readFileSync(numbersFile, 'utf8'));
    assert.equal(numbers.areas.RUN.codes['RUN.INPUT_MISSING'], 4, 'a number given before never changes');
    const missing = readFileSync(join(out, 'errors/run-input-missing.md'), 'utf8');
    assert.match(missing, /<dt>Reference<\/dt><dd class="ok-mono">E-0007-004<\/dd>/);
    assert.match(missing, /^pagination_next: "errors\/run-bad"$/m);
    assert.doesNotMatch(missing, /^pagination_prev:/m);
    assert.match(readFileSync(join(out, 'errors/run-bad.md'), 'utf8'), /^pagination_prev: "errors\/run-input-missing"$/m);
    assert.match(readFileSync(join(out, 'errors/areas/run.md'), 'utf8'), /\| E-0007-004 \| \[RUN\.INPUT_MISSING\]/);

    const mdx = readFileSync(join(out, 'errors/index.mdx'), 'utf8');
    assert.match(mdx, /^displayed_sidebar: null$/m);
    assert.match(mdx, /import data from '\.\/_list\.json';\n\n<ListPage data=\{data\} \/>/);
    const list = JSON.parse(readFileSync(join(out, 'errors/_list.json'), 'utf8'));
    assert.equal(list.base, '/9.9.9/errors');
    assert.deepEqual(list.rows.map((x) => x.ref), ['E-0007-004', 'E-0007-005', 'E-0008-001']);
    assert.deepEqual(list.rows[0], { ref: 'E-0007-004', code: 'RUN.INPUT_MISSING', area: 'RUN', group: 'Runs, platform and security', means: 'Missing', to: '/9.9.9/errors/run-input-missing' });
    assert.deepEqual(list.filters.map((f) => f.name), ['group', 'area']);
    assert.deepEqual(list.columns.map((c) => c.label), ['Reference', 'Code', 'Area', 'What it means']);
    assert.deepEqual(list.groups.map((g) => [g.label, g.items.map((i) => i.value)]), [['Runs, platform and security', ['RUN']], ['Other', ['AAA']]]);

    const cmds = JSON.parse(readFileSync(join(out, 'commands/_list.json'), 'utf8'));
    assert.deepEqual(cmds.rows[0], { name: 'Open workbook', toolkit: 'Excel', tk: 'ooa.excel', group: 'Office files, email and documents', kind: 'Command',
      id: 'ooa.excel/open_workbook', description: 'Opens | a file', to: '/9.9.9/commands/ooa/excel/open-workbook' });
    assert.deepEqual(cmds.filters.map((f) => f.name), ['group', 'toolkit', 'type']);
    const pages = JSON.parse(readFileSync(join(out, 'pages/_list.json'), 'utf8'));
    assert.ok(pages.rows.some((x) => x.title === 'Agent Activity' && x.section === 'Run' && x.to === '/9.9.9/pages/activity'));
    assert.ok(existsSync(join(out, 'commands/index.mdx')) && existsSync(join(out, 'pages/index.mdx')));
  } finally { rmSync(plat, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('categories: a page per category and per learning path; missing pages and headings are left out with a warning', () => {
  const plat = fakePlatform();
  const out = mkdtempSync(join(tmpdir(), 'ooa-docs-'));
  const cats = join(plat, 'cats.json');
  const mod = (id, links, who = ['builder'], hosting = 'both') => ({ id, title: id, who, hosting, what: 'What `ooa run` does.', steps: ['One'], links });
  writeFileSync(cats, JSON.stringify({
    roles: [{ key: 'builder', label: 'Builder', text: 'You build' }], hosting: [{ key: 'installed', label: 'On our servers', text: '' }],
    categories: [{ key: 'build', title: 'Build', icon: 'blocks', color: 'blue', line: 'Make agents.', modules: [
      mod('start', [{ to: 'user-guide/getting-started#agent-activity-at-a-glance', label: 'Glance' }, { to: 'user-guide/getting-started#no-such', label: 'Gone heading' }, { to: 'nowhere', label: 'Gone page' }]),
      mod('cli', [{ to: 'reference/cli', label: 'CLI' }], ['builder'], 'installed')] }],
    paths: { builder: ['cli', 'start'] },
  }));
  try {
    const r = generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json'), categoriesFile: cats });
    const page = readFileSync(join(out, 'build/index.mdx'), 'utf8');
    assert.match(page, /^slug: "\/build"$/m);
    assert.match(page, /<CategoryPage data=/);
    assert.match(page, /"to":"\/9\.9\.9\/user-guide\/getting-started#agent-activity-at-a-glance"/);
    assert.match(page, /"to":"\/9\.9\.9\/user-guide\/getting-started","label":"Gone heading"/);
    assert.doesNotMatch(page, /Gone page/);
    assert.ok(r.warnings.some((w) => /start links to nowhere/.test(w)));
    assert.ok(r.warnings.some((w) => /has no heading #no-such/.test(w)));
    const path = readFileSync(join(out, 'paths/builder.mdx'), 'utf8');
    assert.match(path, /"steps":\[\{"id":"cli"[\s\S]*"id":"start"/);
    const meta = JSON.parse(readFileSync(join(out, 'categories.generated.json'), 'utf8'));
    assert.deepEqual(meta.categories[0].modules.map((m) => m.to), ['/9.9.9/build#start', '/9.9.9/build#cli']);
    assert.match(readFileSync(join(out, 'index.mdx'), 'utf8'), /"categories":\[\{"key":"build","title":"Build"/);
    const home = JSON.parse(readFileSync(join(out, 'index.mdx'), 'utf8').match(/<DocsHome data=\{(.*)\} \/>/)[1]);
    assert.deepEqual(home.categories[0].modules, [{ title: meta.categories[0].modules[0].title, to: '/9.9.9/build#start' }, { title: meta.categories[0].modules[1].title, to: '/9.9.9/build#cli' }]);
    assert.ok(home.paths.every((p) => Number.isInteger(p.count)));
    writeFileSync(cats, JSON.stringify({ roles: [], hosting: [], categories: [{ key: 'x', title: 'X', modules: [mod('a', [])] }], paths: {} }));
    assert.throws(() => generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json'), categoriesFile: cats }), /names the role builder/);
  } finally {
    rmSync(plat, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
  }
});

test('generate: a page that left the product sends its old address on to the guide that has it now', () => {
  const plat = fakePlatform();
  const out = mkdtempSync(join(tmpdir(), 'ooa-docs-'));
  try {
    generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json') });
    assert.ok(!existsSync(join(out, 'pages/setup.mdx')), 'no stub while the guide is not there');
    writeFileSync(join(plat, 'docs/user-guide/17-install-and-set-up-checklist.md'), '# Install and set up checklist\n');
    generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out, numbersFile: join(out, 'numbers.json') });
    const stub = readFileSync(join(out, 'pages/setup.mdx'), 'utf8');
    assert.match(stub, /^slug: "\/pages\/setup"$/m);
    assert.match(stub, /^unlisted: true$/m);
    assert.match(stub, /<meta httpEquiv="refresh" content="0; url=\.\.\/user-guide\/install-and-set-up-checklist" \/>/);
    assert.match(stub, /\[Install and set up checklist\]\(\.\.\/user-guide\/17-install-and-set-up-checklist\.md\)/);
  } finally { rmSync(plat, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});
