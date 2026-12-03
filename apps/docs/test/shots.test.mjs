import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findShot, headingWords, insertAfterHeading, pngSize, shotHtml, shotNameForKey } from '../scripts/lib/shots.mjs';
import { brandTokens } from '../scripts/sync-brand.mjs';
import { pngHeader } from './helpers/png.mjs';

test('png size, names and missing files', () => {
  const d = mkdtempSync(join(tmpdir(), 'ooa-shots-'));
  try {
    writeFileSync(join(d, 'page-activity.png'), pngHeader(1440, 900));
    writeFileSync(join(d, 'not-a-png.png'), 'hello, this is not a picture at all');
    assert.deepEqual(pngSize(join(d, 'page-activity.png')), { width: 1440, height: 900 });
    assert.equal(pngSize(join(d, 'not-a-png.png')), null);
    assert.equal(pngSize(join(d, 'missing.png')), null);
    assert.equal(shotNameForKey('page:activity'), 'page-activity');
    assert.equal(shotNameForKey('studio:agents-public'), 'studio-agents-public');
    assert.deepEqual(findShot(d, 'page-activity'), { name: 'page-activity', src: '/img/shots/page-activity.png', width: 1440, height: 900 });
    assert.equal(findShot(d, 'missing'), null);
    assert.equal(findShot(d, undefined), null);
    assert.equal(findShot(d, '../etc/passwd'), null);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('figure html: escaped, sized, lazy', () => {
  const html = shotHtml({ src: '/img/shots/a.png', width: 1440, height: 900 }, { alt: 'Rules & "limits" <x>', caption: 'A <b> caption' });
  assert.match(html, /^<figure class="shot">/);
  assert.match(html, /alt="Rules &amp; &quot;limits&quot; &lt;x&gt;"/);
  assert.match(html, /width="1440" height="900" loading="lazy"/);
  assert.match(html, /<figcaption>A &lt;b&gt; caption<\/figcaption><\/figure>$/);
  assert.ok(!html.includes('\n'), 'one line, so CommonMark keeps it one HTML block');
});

test('heading words ignore numbers and marks', () => {
  assert.equal(headingWords('5.1 Create an agent'), 'create an agent');
  assert.equal(headingWords('6a. Decision tables'), 'decision tables');
  assert.equal(headingWords('2. Agent Activity: what is running'), 'agent activity: what is running');
  assert.equal(headingWords('`ooa` *run*'), 'ooa run');
});

test('insert after the first paragraph under a heading; not in code; not found -> null', () => {
  const md = '## 1. Intro\n\nHello.\nStill hello.\n\nNext.\n\n```\n## 2. Fake\n```\n\n## 2. Fake\n\n- a list\n';
  const a = insertAfterHeading(md, 'Intro', '<figure/>');
  assert.match(a, /Still hello\.\n\n<figure\/>\n\nNext\./);
  const b = insertAfterHeading(md, '2. Fake', '<figure/>');
  assert.match(b, /```\n## 2\. Fake\n```/, 'the heading in the code block is left alone');
  assert.match(b, /\n## 2\. Fake\n\n<figure\/>\n\n+- a list/, 'a list follows: straight after the heading');
  assert.equal(insertAfterHeading(md, 'Nothing', '<figure/>'), null);
});

test('brand tokens: font faces point at /brand/fonts, :root kept', () => {
  const css = readFileSync(new URL('../../../packages/brand/brand.css', import.meta.url), 'utf8');
  const t = brandTokens(css);
  assert.match(t, /url\("\/brand\/fonts\/inter-latin-wght-normal\.woff2"\)/);
  assert.ok(!/url\("brand\//.test(t));
  assert.match(t, /--navy: #1F2A5C/);
  assert.ok(!t.includes('.row'), 'no layout rules, only tokens');
  assert.throws(() => brandTokens('body {}'));
});

test('shots.json names only chapters and keys that look right', () => {
  const m = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
  for (const c of m.chapters) {
    assert.match(c.file, /^user-guide\/\d\d-[a-z0-9-]+\.md$|^user-guide\/00-README\.md$/, c.file);
    assert.ok(c.after && c.shot && c.caption, JSON.stringify(c));
  }
  for (const [k, v] of Object.entries(m.pages)) assert.match(`${k} ${v}`, /^[a-z]+:[a-z0-9-]+ [a-z0-9-]+$/);
});
