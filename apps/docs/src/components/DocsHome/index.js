// The docs home page (docs/index.mdx, written by scripts/generate.mjs with the data below): a navy hero with the search
// box, the six categories (data/categories.json), a learning path per role, popular topics and the reference lists.
// Only pages that exist are passed in.
import React, { useState } from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { useHistory } from '@docusaurus/router';
import { CatIcon } from '@site/src/components/DocsPrefs';

/** Our own stroke icons on a 24 px grid. */
const ICONS = {
  rocket: <><path d="M5 15c-1.5 1.3-2 4-2 6 2 0 4.7-.5 6-2" /><path d="M9 18l-3-3c1-4 4-9 9.5-11L20 4l0 .5C18 10 13 13 9 18z" /><circle cx="14.5" cy="9.5" r="1.6" /></>,
  studio: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /><path d="M8 13h3M8 16h6" /><path d="M15 13l2 1.5-2 1.5" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  shield: <><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" /><path d="M9 12l2 2 4-4" /></>,
  document: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></>,
  blocks: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><path d="M17 14v6M14 17h6" /></>,
  alert: <><path d="M12 4l9 16H3z" /><path d="M12 10v4.5" /><path d="M12 17.5v.01" /></>,
  spark: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="M7.5 7.5l2 2M14.5 14.5l2 2M16.5 7.5l-2 2M9.5 14.5l-2 2" /></>,
  server: <><rect x="4" y="4" width="16" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="16" height="6.5" rx="1.5" /><path d="M8 7.25h.01M8 16.75h.01M12 7.25h4M12 16.75h4" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  arrow: <><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>,
  support: <><path d="M4 13v-1a8 8 0 0 1 16 0v1" /><rect x="3.5" y="13" width="4" height="6" rx="1.5" /><rect x="16.5" y="13" width="4" height="6" rx="1.5" /></>,
  download: <><path d="M12 4v11" /><path d="M7.5 10.5L12 15l4.5-4.5" /><path d="M5 19.5h14" /></>,
};

export function Icon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[name] ?? ICONS.document}</svg>;
}

function HeroSearch() {
  const searchUrl = useBaseUrl('/search');
  const history = useHistory();
  const [q, setQ] = useState('');
  // the site's own search page (local index, nothing leaves the site); the form also works before scripts load
  const go = (e) => {
    e.preventDefault();
    history.push(q.trim() ? `${searchUrl}?q=${encodeURIComponent(q.trim())}` : searchUrl);
  };
  return (
    <form className="home-search" role="search" action={searchUrl} method="get" onSubmit={go}>
      <label htmlFor="home-search-q" className="sr-only">Search the documentation</label>
      <span className="home-search__icon"><Icon name="search" /></span>
      <input id="home-search-q" name="q" type="search" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search guides, commands and error codes" autoComplete="off" />
      <button type="submit" className="home-btn">Search</button>
    </form>
  );
}

export default function DocsHome({ data }) {
  const { lead, stats = [], hero, tiles = [], popular = [], roles = [], categories = [], paths = [] } = data;
  return (
    <div className="docs-home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-wrap home-hero__grid">
          <div className="home-hero__text">
            <p className="home-eyebrow">Documentation</p>
            <h1 id="home-title">Build, run and manage your automation</h1>
            <p className="home-lead">{lead}</p>
            <HeroSearch />
            <ul className="home-stats" aria-label="In these docs">
              {stats.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
          <div className="home-hero__media">
            {hero ? (
              <figure className="shot">
                <div className="bar" aria-hidden="true"><i /><i /><i /></div>
                <img src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} decoding="async" fetchpriority="high" />
                <figcaption className="sr-only">{hero.caption}</figcaption>
              </figure>
            ) : roles.length > 0 && (
              <nav className="home-roles" aria-labelledby="home-roles-title">
                <h2 id="home-roles-title">Start here</h2>
                <ul>
                  {roles.map((r) => (
                    <li key={r.to}>
                      <Link to={r.to}><strong>{r.title}</strong><span>{r.text}</span><Icon name="arrow" /></Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>
      </section>

      <div className="home-wrap home-body">
        {categories.length > 0 && (
          <section aria-labelledby="home-cats">
            <h2 id="home-cats">Start with what you want to do</h2>
            <p className="home-sub">Each category is made of short modules: what it is, who it is for, the steps, and where to go deeper.</p>
            <div className="home-cats">
              {categories.map((c) => (
                <Link key={c.key} className={`home-cat dp-${c.color}`} to={c.to}>
                  <span className="dp-icon dp-icon--lg"><CatIcon name={c.icon} /></span>
                  <strong>{c.title}</strong>
                  <span className="home-tile__text">{c.line}</span>
                  <span className="home-cat__count">{c.count} modules<Icon name="arrow" /></span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {paths.length > 0 && (
          <section aria-labelledby="home-paths" className="home-section">
            <h2 id="home-paths">Or follow the path for your role</h2>
            <ul className="home-paths">
              {paths.map((p) => (
                <li key={p.to}><Link to={p.to}><strong>{p.label}</strong><span>{p.text}</span></Link></li>
              ))}
            </ul>
          </section>
        )}

        {popular.length > 0 && (
          <section aria-labelledby="home-popular" className="home-section">
            <h2 id="home-popular">Popular topics</h2>
            <ul className="home-popular">
              {popular.map((p) => (
                <li key={p.to}><Link to={p.to}><span>{p.label}</span><small>{p.page}</small></Link></li>
              ))}
            </ul>
          </section>
        )}

        {tiles.length > 0 && (
          <section aria-labelledby="home-areas" className="home-section">
            <h2 id="home-areas">Reference</h2>
            <div className="home-tiles">
              {tiles.map((t) => (
                <Link key={t.to} className="home-tile" to={t.to}>
                  <span className="home-icon"><Icon name={t.icon} /></span>
                  <span><strong>{t.title}</strong><span className="home-tile__text">{t.text}</span></span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
