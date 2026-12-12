// The docs lists' logic (src/components/ListPage/list.mjs) works like the shared page kit (packages/portal-frame/kit.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as kit from '../../../packages/portal-frame/kit.mjs';
import { applyList, compareBy, fill, hrefWith, listState, pageWindow } from '../src/components/ListPage/list.mjs';

const filters = [{ name: 'area', options: [{ value: 'RUN' }, { value: 'EXCEL' }] }, { name: 'type', key: 'kind' }];
const sort = { name: 'sort', options: [{ value: 'ref' }, { value: 'code' }] };
const rows = Array.from({ length: 130 }, (_, i) => ({ ref: `E-0001-${String(i + 1).padStart(3, '0')}`, code: `RUN.C${i}`, area: i % 2 ? 'RUN' : 'EXCEL', kind: i % 3 ? 'a' : 'b' }));

test('state, address and results are the same as the page kit\'s', () => {
  for (const qs of ['', 'q=c1&area=RUN&page=2', 'area=NOPE&per=50&sort=code', 'per=7&page=x', 'type=b&per=100&page=9']) {
    const a = listState(qs, { filters, sort });
    assert.deepEqual(a, kit.listState(qs, { filters, sort }), qs);
    const sorts = { ref: compareBy(['ref']), code: compareBy(['code']) };
    assert.deepEqual(applyList(rows, a, { searchIn: ['code'], filters, sorts }), kit.applyList(rows, a, { searchIn: ['code'], filters, sorts }), qs);
    for (const ch of [{ page: 3 }, { area: null }, { q: 'x y' }]) assert.equal(hrefWith('/0.2.0/errors', qs, ch), kit.hrefWith('/0.2.0/errors', qs, ch));
  }
});

test('page numbers: first, last, around the current page, gaps', () => {
  assert.deepEqual(pageWindow(1, 1), [1]);
  assert.deepEqual(pageWindow(5, 74), [1, 0, 4, 5, 6, 0, 74]);
  assert.deepEqual(pageWindow(2, 3), [1, 2, 3]);
});

test('sorting by keys compares numbers inside text as numbers; words are filled in', () => {
  assert.deepEqual([{ n: 'a10' }, { n: 'a9' }].sort(compareBy(['n'])).map((x) => x.n), ['a9', 'a10']);
  assert.equal(fill('Showing {from}–{to} of {total}', { from: 1, to: 25, total: 1841 }), 'Showing 1–25 of 1,841');
});
