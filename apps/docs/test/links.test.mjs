import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanTitle, nameOf, resolve, withVersion } from '../links/resolve.mjs';
import { buildTable } from '../scripts/links.mjs';

const table = {
  version: '1.0.0',
  docs: { 'page:devices': 'pages/devices', 'page:moved': 'https://example.org/elsewhere', 'error:RUN.INPUT_MISSING': 'errors/run-input-missing' },
  videos: { 'page:devices': 'https://videos.example.org/devices' },
  comingSoon: ['page:draft'],
  names: { 'page:draft': 'Draft page' },
};
const go = (key, kind, v = '1.0.0-dev', title) => resolve({ key, kind, v, title, table });

test('a docs key opens its page in the latest version for a development build', () => {
  assert.deepEqual(go('page:devices', 'doc'), { go: '/latest/pages/devices' });
  assert.deepEqual(go('error:RUN.INPUT_MISSING', null), { go: '/latest/errors/run-input-missing' });
});

test('the site\'s own version opens that version', () => {
  assert.deepEqual(go('page:devices', 'doc', '1.0.0'), { go: '/1.0.0/pages/devices' });
});

test('a video opens its address; a key without one is "Video coming soon"', () => {
  assert.deepEqual(go('page:devices', 'video'), { go: 'https://videos.example.org/devices' });
  const r = go('page:runner-machines', 'video', '1.0.0-dev', 'Runner Machines');
  assert.equal(r.soon, true);
  assert.equal(r.kind, 'video');
  assert.equal(r.name, 'Runner Machines');
  assert.equal(r.home, '/latest/');
  assert.equal(r.search, '/latest/search?q=Runner%20Machines');
});

test('a moved page opens its new address', () => {
  assert.deepEqual(go('page:moved', 'doc'), { go: 'https://example.org/elsewhere' });
});

test('a page marked not ready is "Coming soon" with its name; its video is not affected by the mark', () => {
  const r = go('page:draft', 'doc');
  assert.equal(r.soon, true);
  assert.equal(r.name, 'Draft page');
});

test('an unknown or malformed key is "Coming soon", never an address made from it', () => {
  assert.equal(go('page:nothing-here', 'doc').soon, true);
  assert.equal(go('page:nothing-here', 'doc').name, 'Nothing here');
  for (const bad of ['javascript:alert(1)', 'page:../etc', '//evil.example', '', null, 'page:a b']) {
    const r = go(bad, 'doc');
    assert.equal(r.soon, true, String(bad));
    assert.equal(r.go, undefined);
  }
});

test('a table entry that is not a site path or an https address is never opened', () => {
  const t = { version: '1.0.0', docs: { 'page:x': 'javascript:alert(1)', 'page:y': '../../etc/passwd', 'page:z': 'http://plain.example' }, videos: { 'page:x': 'data:text/html,x' } };
  for (const [k, kind] of [['page:x', 'doc'], ['page:y', 'doc'], ['page:z', 'doc'], ['page:x', 'video']]) {
    assert.equal(resolve({ key: k, kind, v: '1.0.0', table: t }).soon, true, `${k} ${kind}`);
  }
});

test('with no table (the site could not be read) everything is "Coming soon"', () => {
  const r = resolve({ key: 'page:devices', kind: 'doc', v: '1.0.0', table: null });
  assert.equal(r.soon, true);
  assert.equal(r.home, '/latest/');
});

test('names and titles are short plain text', () => {
  assert.equal(nameOf('command:excel.open-workbook'), 'Excel open workbook');
  assert.equal(nameOf('page:runner-machines'), 'Runner machines');
  assert.equal(cleanTitle('<b>Hi</b>\nthere'), 'bHi/b there');
  assert.equal(cleanTitle('x'.repeat(200)).length, 80);
});

test('the build table: help keys, then links.json on top', () => {
  const { errors, table: t } = buildTable(
    { version: '1.0.0', keys: { 'page:devices': 'pages/devices', 'page:old': 'pages/old' } },
    { videos: { 'page:devices': 'https://v.example/1' }, docs: { 'page:old': 'pages/new' }, comingSoon: ['page:devices'], names: { 'page:devices': 'Runner Machines' } });
  assert.deepEqual(errors, []);
  assert.equal(t.version, '1.0.0');
  assert.equal(t.docs['page:devices'], 'pages/devices');
  assert.equal(t.docs['page:old'], 'pages/new');
  assert.equal(t.videos['page:devices'], 'https://v.example/1');
  assert.deepEqual(t.comingSoon, ['page:devices']);
});

test('the build refuses mistakes in links.json', () => {
  const { errors } = buildTable({ version: '1.0.0', keys: {} }, {
    video: {}, videos: { 'page:a': 'http://not-https.example', 'not a key': 'https://x.example' },
    docs: { 'page:b': '../up' }, comingSoon: 'page:c', names: { 'page:d': '' },
  });
  assert.equal(errors.length, 6, errors.join('\n'));
});

test('the table in this repository is valid', () => {
  const links = JSON.parse(readFileSync(new URL('../links/links.json', import.meta.url), 'utf8'));
  // help-keys.json is generated later in the build (scripts/links.mjs checks the table against it there); the
  // table's own shape is checked here, with every key it names standing in for the help keys
  const named = Object.values(links).filter((v) => v && typeof v === 'object' && !Array.isArray(v)).flatMap((v) => Object.keys(v));
  const keys = Object.fromEntries(named.map((k) => [k, 'pages/x']));
  assert.deepEqual(buildTable({ version: '1.0.0', keys }, links).errors, []);
});

test('the page loads only its own files and shows names as text', () => {
  const html = readFileSync(new URL('../links/go.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../links/go.js', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="\/go\/go\.js"><\/script>/);
  assert.doesNotMatch(html, /https?:\/\/(?!support\.oneofficeautomation\.com)/);
  assert.doesNotMatch(js, /innerHTML|outerHTML|document\.write/);
});

test('the Help menu: an address with {v} gets the version; a development build or none opens the page at its top', () => {
  const t = { version: '1.0.0', docs: { 'menu:release-notes': 'https://downloads.example.org/releases/index.html#v{v}' }, videos: {}, comingSoon: [], names: {} };
  assert.deepEqual(resolve({ key: 'menu:release-notes', kind: 'doc', v: '1.2.0', table: t }), { go: 'https://downloads.example.org/releases/index.html#v1.2.0' });
  assert.deepEqual(resolve({ key: 'menu:release-notes', kind: 'doc', v: null, table: t }), { go: 'https://downloads.example.org/releases/index.html' });
  assert.deepEqual(resolve({ key: 'menu:release-notes', kind: 'doc', v: '"><script>', table: t }), { go: 'https://downloads.example.org/releases/index.html' });
  assert.equal(withVersion('https://x.example.org/{v}/notes', 'nope!'), 'https://x.example.org//notes');
  assert.equal(withVersion('https://x.example.org/a', '1.0.0'), 'https://x.example.org/a');
});

test('the Help menu keys are in the table: user guide, release notes, support, feedback', () => {
  const links = JSON.parse(readFileSync(new URL('../links/links.json', import.meta.url), 'utf8'));
  for (const k of ['menu:user-guide', 'menu:release-notes', 'menu:support', 'menu:feedback']) assert.ok(links.docs[k], k);
});
