// The staff-only section: what is copied out of the Handbook, what stops the build, and the check that nothing of it
// reaches the public site. Run: node --test apps/docs/test/internal.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyInternal, internalTree, readSources } from '../scripts/internal.mjs';
import { checkInternal } from '../scripts/check-internal.mjs';

function handbook(files, sources) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hb-'));
  for (const [f, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), text); }
  mkdirSync(path.join(dir, 'internal-docs'), { recursive: true });
  writeFileSync(path.join(dir, 'internal-docs', 'sources.json'), JSON.stringify(sources ?? {
    sections: [{ from: 'internal-docs', to: '.', label: 'Overview', position: 0 }, { from: 'technical', to: 'technical', label: 'Technical', position: 3 }],
    skip: ['internal-docs/README.md', 'internal-docs/sources.json'],
  }));
  return dir;
}

test('copies the listed folders (pages and pictures only), skips what is listed, names each section', () => {
  const hb = handbook({
    'internal-docs/index.md': '# Internal documentation (staff only)', 'internal-docs/README.md': '# about', 'internal-docs/architecture/img/a.svg': '<svg/>',
    'technical/01-host.md': '# Host', 'technical/list.csv': 'a,b', 'credentials/x.md': '# not listed', 'technical/.hidden.md': 'x',
  });
  const out = path.join(hb, 'out');
  try {
    const files = copyInternal(hb, out).sort();
    assert.deepEqual(files, ['architecture/img/a.svg', 'index.md', 'technical/01-host.md']);
    assert.deepEqual(JSON.parse(readFileSync(path.join(out, 'technical', '_category_.json'), 'utf8')), { label: 'Technical', position: 3, link: { type: 'generated-index', slug: '/technical/' } });
    assert.ok(!existsSync(path.join(out, 'credentials')));
    assert.deepEqual(internalTree(hb), [{ label: 'Overview', to: '/internal/', match: [] }, { label: 'Technical', to: '/internal/technical/', match: ['technical'] }]);
  } finally { rmSync(hb, { recursive: true, force: true }); }
});

test('a page that looks like it holds a secret value stops the build', () => {
  for (const value of ['-----BEGIN OPENSSH PRIVATE KEY-----', `ghp_${'a'.repeat(36)}`, `sk-${'b'.repeat(40)}`]) {
    const hb = handbook({ 'internal-docs/index.md': '# x', 'technical/a.md': `key: ${value}` });
    try { assert.throws(() => copyInternal(hb, path.join(hb, 'out')), /holds a secret value/); } finally { rmSync(hb, { recursive: true, force: true }); }
  }
});

test('the list may not point outside the Handbook', () => {
  for (const bad of [{ from: '../x', to: 'x', label: 'X' }, { from: 'technical', to: '../../x', label: 'X' }]) {
    const hb = handbook({ 'internal-docs/index.md': '# x' }, { sections: [bad] });
    try { assert.throws(() => readSources(hb), /bad section/); } finally { rmSync(hb, { recursive: true, force: true }); }
  }
});

test('the leak check: the section must be complete under /internal/ and absent everywhere else', () => {
  const dist = mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  const put = (f, t) => { mkdirSync(path.dirname(path.join(dist, f)), { recursive: true }); writeFileSync(path.join(dist, f), t); };
  try {
    put('0.2.0/index.html', '<p>public</p>');
    assert.match(checkInternal(dist).join('\n'), /internal\/index.html is missing/);
    put('internal/index.html', '<meta name="robots" content="noindex, nofollow"><h1>Internal documentation (staff only)</h1>');
    assert.deepEqual(checkInternal(dist), []);
    put('search-index.json', '{"t":"see /srv/portals/support"}');
    put('assets/js/main.js', 'x="identity-credentials-access"');
    const p = checkInternal(dist).join('\n');
    assert.match(p, /search-index.json \(public\) contains/);
    assert.match(p, /assets\/js\/main.js \(public\) contains/);
  } finally { rmSync(dist, { recursive: true, force: true }); }
});
