import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commandKey, helpPath } from '../scripts/lib/helpkeys.mjs';
import { headingId, mdText, rewriteLinks } from '../scripts/generate.mjs';
import { generate } from '../scripts/generate.mjs';

test('help addresses match the product (cases from platform/ui/src/shell/helpCatalogue.test.ts)', () => {
  assert.equal(helpPath('page:activity'), 'pages/activity');
  assert.equal(helpPath('command:excel.open-workbook'), 'commands/excel/open-workbook');
  assert.equal(helpPath('error:RUN.INPUT_MISSING'), 'errors/run-input-missing');
  assert.equal(commandKey('excel/openWorkbook'), 'command:excel.open-workbook');
  assert.equal(helpPath(commandKey('ooa.active_directory/add_to_group')), 'commands/ooa/active-directory/add-to-group');
  assert.equal(helpPath('docs:overview'), 'docss/overview');
  assert.equal(helpPath('item:TaskBot'), 'items/taskbot');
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
    const r = generate({ platformDir: plat, out, contentDir: join(plat, 'none'), metaDir: out });
    assert.equal(r.version, '9.9.9');
    for (const p of ['pages/activity', 'dialogs/run', 'settings/general', 'items/taskbot', 'commands/ooa/excel/open-workbook', 'errors/run-input-missing', 'errors/areas/run', 'index', 'user-guide/index', 'user-guide/01-getting-started'])
      assert.ok(existsSync(join(out, `${p}.md`)), p);
    assert.ok(!existsSync(join(out, 'studios/agents.md')), 'a key prefix is not a page');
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
