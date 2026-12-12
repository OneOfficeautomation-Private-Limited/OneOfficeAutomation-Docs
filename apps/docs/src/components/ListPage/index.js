// A list page in the page kit's look A (packages/portal-frame/kit.mjs and kit.css, enterprise batch 12 Dec 2026), drawn
// in React for the static docs site: header with counts, search, drop-down filters and sort, chips with × and Clear all,
// "Showing x–y of N", the grouped list on the left (groups fold), the numbered table, 25/50/100 rows and page numbers.
// Same markup and class names as renderListPage, so it looks like the lists on the other portals.
// Everything is in the address (?q=…&area=…&page=2): the server-made HTML shows the first page; in the browser the
// page reads location.search and writes it back (history), so a view can be bookmarked or shared and Back works.
// Without scripts the links and the form still work (they load the page, which then shows the first page).
// `data` is written by scripts/generate.mjs (the page's _list.json); the words are the frame's (text/<lang>.json).
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useHistory, useLocation } from '@docusaurus/router';
import { applyList, compareBy, fill, hrefWith, listState, pageWindow, PER_PAGE } from './list.mjs';

const CARET = <path d="M6 9l6 6 6-6" />;
const SEARCH = <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>;
const Ico = ({ children }) => (
  <svg className="ok-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

// a plain click on a list link changes the address in place; other clicks (new tab) keep the browser's way
const Go = createContext(null);
function A({ href, children, ...rest }) {
  const go = useContext(Go);
  return <a href={href} {...rest} onClick={(e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href); }}>{children}</a>;
}

/** t(key, vars) from the frame's words for the page's language (English underneath). */
export function useWords() {
  const { siteConfig, i18n } = useDocusaurusContext();
  const all = siteConfig.customFields.frameWords ?? {};
  const words = { ...(all.en ?? {}), ...(all[i18n.currentLocale] ?? {}) };
  return (key, vars) => fill(words[key] ?? key, vars);
}

export default function ListPage({ data }) {
  const t = useWords();
  const history = useHistory();
  const location = useLocation();
  // the first render matches the server's HTML (no query); after that the address decides
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const search = ready ? location.search : '';
  const query = useMemo(() => new URLSearchParams(search), [search]);
  const base = data.base;
  const filters = data.filters ?? [];
  const state = listState(query, { filters, sort: data.sort });
  const sorts = useMemo(() => Object.fromEntries((data.sort?.options ?? []).map((o) => [o.value, compareBy(o.keys)])), [data]);
  const result = useMemo(() => applyList(data.rows, state, { searchIn: data.searchIn, filters, sorts }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, search, sorts]);

  const top = useRef(null);
  const go = (href, { replace = false, scroll = true } = {}) => {
    if (replace) history.replace(href); else history.push(href);
    if (scroll && top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView();
  };

  // the search box: typed words apply after a short pause, and at once with Enter
  const [q, setQ] = useState(state.q);
  useEffect(() => { setQ(state.q); }, [state.q]);
  const timer = useRef(null);
  const applyQ = (value, replace) => { clearTimeout(timer.current); if (value.trim() !== state.q) go(hrefWith(base, query, { q: value.trim() || null }), { replace, scroll: false }); };
  const onType = (e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => applyQ(v, true), 350); };
  useEffect(() => () => clearTimeout(timer.current), []);

  const select = (name, label, options, value, anyLabel) => (
    <label className="ok-select" key={name}>
      <span className="ok-select-label">{label}</span>
      <select name={name} value={value ?? ''} onChange={(e) => go(hrefWith(base, query, { [name]: e.target.value || null }), { scroll: false })}>
        {anyLabel ? <option value="">{anyLabel}</option> : null}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Ico>{CARET}</Ico>
    </label>
  );

  const chips = Object.entries(state.filters).map(([name, value]) => {
    const f = filters.find((x) => x.name === name);
    const label = `${f?.label ?? name}: ${f?.options?.find((o) => String(o.value) === value)?.label ?? value}`;
    return <span className="ok-chip" key={name}>{label}<A href={hrefWith(base, query, { [name]: null })} aria-label={t('kit.removeFilter', { label })}>×</A></span>;
  });
  if (state.q) chips.unshift(<span className="ok-chip" key="q">“{state.q}”<A href={hrefWith(base, query, { q: null })} aria-label={t('kit.removeFilter', { label: state.q })}>×</A></span>);
  const clearHref = hrefWith(base, query, Object.fromEntries([['q', null], ...filters.map((f) => [f.name, null])]));
  const clearAll = chips.length ? <A className="ok-clear" href={clearHref}>{t('kit.clearAll')}</A> : null;

  const cols = [{ key: '__no', label: t('kit.no'), width: 6, cls: 'num' }, ...(data.columns ?? [])];
  const widthClass = (w) => { const n = Math.round(parseFloat(w) / 2) * 2; return n >= 4 && n <= 60 ? `ok-w-${n}` : undefined; };
  const r = result;

  return (
    <Go.Provider value={go}>
    <div className="ok-page-kit ok-in-docs" ref={top}>
      <header className="ok-head">
        <div className="ok-head-text">
          {data.eyebrow ? <div className="ok-eyebrow">{data.eyebrow}</div> : null}
          <h1 className="ok-title">{data.title}</h1>
          {data.intro ? <p className="ok-intro">{data.intro}</p> : null}
        </div>
        {data.badges?.length ? <div className="ok-head-side">{data.badges.map((b) => <span className="ok-badge" key={b}>{b}</span>)}</div> : null}
      </header>

      <div className="ok-bar">
        <form className={`ok-filters${ready ? ' ok-live' : ''}`} method="get" action={base} role="search"
          onSubmit={(e) => { e.preventDefault(); applyQ(q, false); }}>
          {query.get('per') ? <input type="hidden" name="per" value={query.get('per')} /> : null}
          <label className="ok-find">
            <span className="ok-sr">{t('kit.find')}</span>
            <Ico>{SEARCH}</Ico>
            <input type="search" name="q" value={q} onChange={onType} placeholder={data.search?.placeholder ?? t('kit.find')} />
          </label>
          {filters.map((f) => select(f.name, f.label, f.options, state.filters[f.name], t('kit.any')))}
          {data.sort ? select(data.sort.name ?? 'sort', data.sort.label ?? t('kit.sort'), data.sort.options, state.sort) : null}
          <button type="submit" className="ok-apply">{t('kit.apply')}</button>
        </form>
        <div className="ok-status">
          {chips}{clearAll}
          <span className="ok-count" role="status">{t('kit.showing', { from: r.from, to: r.to, total: r.total })}</span>
        </div>
      </div>

      <div className={`ok-body${data.groups?.length ? ' ok-has-groups' : ''}`}>
        {data.groups?.length ? (
          <nav className="ok-groups" aria-label={data.groupsLabel ?? t('kit.groups')}>
            {data.groups.map((g) => {
              const inGroup = g.items.some((it) => state.filters[it.filter] === it.value) || (g.filter && state.filters[g.filter] === g.value);
              return (
                <details className="ok-group" key={g.label} open={inGroup || undefined}>
                  <summary><Ico>{CARET}</Ico><span>{g.label}</span>{g.count !== undefined ? <span className="ok-n">{g.count.toLocaleString('en')}</span> : null}</summary>
                  <ul>
                    {g.filter ? (
                      <li><A href={hrefWith(base, query, { [g.filter]: g.value, ...Object.fromEntries(g.items.map((it) => [it.filter, null])) })}
                        aria-current={state.filters[g.filter] === g.value && !g.items.some((it) => state.filters[it.filter]) ? 'page' : undefined}>
                        <span>{t('kit.all')}</span></A></li>
                    ) : null}
                    {g.items.map((it) => (
                      <li key={it.value}>
                        <A href={hrefWith(base, query, { [it.filter]: it.value, ...(g.filter ? { [g.filter]: null } : {}) })} aria-current={state.filters[it.filter] === it.value ? 'page' : undefined}>
                          <span>{it.label}</span>{it.count !== undefined ? <span className="ok-n">{it.count.toLocaleString('en')}</span> : null}
                        </A>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </nav>
        ) : null}

        <div className="ok-results">
          {r.total ? (
            <div className="ok-table-box">
              <table className="ok-table">
                <thead><tr>{cols.map((c) => <th scope="col" key={c.key} className={widthClass(c.width)}>{c.label}</th>)}</tr></thead>
                <tbody>
                  {r.rows.map((row, i) => (
                    <tr key={row[data.columns[0].key] + (row.to ?? i)}>
                      {cols.map((c) => (c.key === '__no'
                        ? <td className="ok-num" key={c.key}>{(r.from + i).toLocaleString('en')}</td>
                        : <td className={c.cls ? `ok-${c.cls}` : undefined} key={c.key}>{c.link && row[c.link] ? <Link to={row[c.link]}>{row[c.key]}</Link> : row[c.key]}</td>))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ok-empty"><strong>{t('kit.none')}</strong><p>{t('kit.noneHint')}</p>{clearAll}</div>
          )}
          {r.total ? (
            <nav className="ok-pager" aria-label={t('kit.page')}>
              <span className="ok-per">{t('kit.rowsPerPage')} {PER_PAGE.map((n) => (n === state.perPage
                ? <span aria-current="true" key={n}>{n}</span>
                : <A href={hrefWith(base, query, { per: n })} key={n}>{n}</A>))}</span>
              <span className="ok-pages">
                {r.page > 1 ? <A className="ok-page" href={hrefWith(base, query, { page: r.page - 1 })} aria-label={t('kit.prev')}>‹</A> : <span className="ok-page ok-off" aria-hidden="true">‹</span>}
                {pageWindow(r.page, r.pages).map((n, i) => (n === 0
                  ? <span className="ok-gap" key={`gap${i}`}>…</span>
                  : n === r.page ? <span className="ok-page" aria-current="page" key={n}>{n}</span>
                    : <A className="ok-page" href={hrefWith(base, query, { page: n })} key={n}>{n}</A>))}
                {r.page < r.pages ? <A className="ok-page" href={hrefWith(base, query, { page: r.page + 1 })} aria-label={t('kit.next')}>›</A> : <span className="ok-page ok-off" aria-hidden="true">›</span>}
              </span>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
    </Go.Provider>
  );
}
