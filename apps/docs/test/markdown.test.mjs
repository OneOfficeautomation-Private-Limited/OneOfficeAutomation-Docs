// scripts/markdown-copies.mjs: the Markdown copy of each page and llms.txt
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryMarkdown, copyLinks, split, urlOfDoc } from '../scripts/markdown-copies.mjs';

test('a page\'s address and its front matter', () => {
  assert.equal(urlOfDoc('user-guide/01-getting-started.md'), 'user-guide/getting-started');
  assert.equal(urlOfDoc('infrastructure/index.md'), 'infrastructure');
  const { fields, body } = split('---\nslug: "/pages/activity"\ntitle: "Agent Activity"\n---\n\nText.\n');
  assert.deepEqual(fields, { slug: '/pages/activity', title: 'Agent Activity' });
  assert.equal(body, 'Text.\n');
});

test('links between pages point at the copies', () => {
  assert.equal(copyLinks('[a](../infrastructure/10-upgrades-releases-and-patching.md#2-x) [b](../errors/index.mdx) [c](https://x.org/a.md) [d](#here)'),
    '[a](../infrastructure/upgrades-releases-and-patching.md#2-x) [b](../errors.md) [c](https://x.org/a.md) [d](#here)');
});

test('a category as Markdown', () => {
  const md = categoryMarkdown({ title: 'Set up', line: 'Install it.', modules: [
    { title: 'Plan', what: 'Size it.', who: ['admin'], hosting: 'installed', steps: ['One', 'Two'], links: [{ to: 'https://d/latest/x.md', label: 'X' }] }] },
  [{ key: 'admin', label: 'Administrator' }], [{ key: 'installed', label: 'On our servers' }]);
  assert.match(md, /^# Set up\n\nInstall it\.\n\n## 1\. Plan\n\nSize it\.\n\nFor: Administrator \(on our servers\)\n\n1\. One\n2\. Two\n\nGo deeper: \[X\]\(https:\/\/d\/latest\/x\.md\)/);
});
