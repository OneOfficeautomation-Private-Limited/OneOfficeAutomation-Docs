// The list logic of the page kit (packages/portal-frame/kit.mjs: listState, applyList, hrefWith) for the docs site,
// where it runs in the browser: kit.mjs itself reads its text files from disk, so it cannot be bundled. The same rules
// and the same address keys (q, the filters, sort, page, per), so a docs list works like a list on any other portal.
// test/list.test.mjs checks these against kit.mjs.

export const PER_PAGE = [25, 50, 100];

/** The list's state from the address: q, each filter, sort, page (from 1), perPage (25, 50 or 100). */
export function listState(query, { filters = [], sort, perPage = 25 } = {}) {
  const q = query instanceof URLSearchParams ? query : new URLSearchParams(query ?? '');
  const n = (v, d) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : d);
  const state = { q: (q.get('q') ?? '').trim(), page: n(q.get('page'), 1), perPage: PER_PAGE.includes(n(q.get('per'), 0)) ? n(q.get('per'), perPage) : perPage, filters: {} };
  for (const f of filters) {
    const v = q.get(f.name);
    if (v && (!f.options || f.options.some((o) => String(o.value) === v))) state.filters[f.name] = v;
  }
  state.sort = sort && sort.options.some((o) => o.value === q.get(sort.name ?? 'sort')) ? q.get(sort.name ?? 'sort') : sort?.options[0]?.value;
  return state;
}

/** base + the query with `changes` applied (null removes a key); page goes back to 1 unless it is changed itself. */
export function hrefWith(base, query, changes = {}) {
  const q = new URLSearchParams(query instanceof URLSearchParams ? query : (query ?? ''));
  if (!('page' in changes)) q.delete('page');
  for (const [k, v] of Object.entries(changes)) { if (v === null || v === undefined || v === '') q.delete(k); else q.set(k, String(v)); }
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

/** A compare function from a sort option's keys (text, numbers in text compared as numbers). */
export function compareBy(keys = []) {
  return (a, b) => {
    for (const k of keys) {
      const c = String(a[k] ?? '').localeCompare(String(b[k] ?? ''), 'en', { numeric: true, sensitivity: 'base' });
      if (c) return c;
    }
    return 0;
  };
}

/** Filters, searches, sorts and cuts one page, as kit.mjs applyList. Returns { rows, total, pages, page, from, to }. */
export function applyList(rows, state, { searchIn = [], filters = [], sorts = {} } = {}) {
  let out = rows ?? [];
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) out = out.filter((r) => { const hay = searchIn.map((k) => String(r[k] ?? '')).join(' ').toLowerCase(); return words.every((w) => hay.includes(w)); });
  for (const f of filters) {
    const v = state.filters[f.name];
    if (v === undefined) continue;
    out = out.filter((r) => (f.test ? f.test(r, v) : String(r[f.key ?? f.name] ?? '') === v));
  }
  if (sorts[state.sort]) out = [...out].sort(sorts[state.sort]);
  const total = out.length;
  const pages = Math.max(1, Math.ceil(total / state.perPage));
  const page = Math.min(state.page, pages);
  const start = (page - 1) * state.perPage;
  return { rows: out.slice(start, start + state.perPage), total, pages, page, from: total ? start + 1 : 0, to: Math.min(start + state.perPage, total) };
}

/** The page numbers to show: first, last, and the ones around the current page; 0 marks a gap. */
export function pageWindow(page, pages) {
  const set = Array.from(new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))).sort((a, b) => a - b);
  const out = [];
  let last = 0;
  for (const n of set) { if (n - last > 1) out.push(0); out.push(n); last = n; }
  return out;
}

/** "Showing {from}–{to} of {total}" with the values put in (numbers written with separators). */
export function fill(text, vars = {}) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (typeof vars[k] === 'number' ? vars[k].toLocaleString('en') : String(vars[k])) : m));
}
