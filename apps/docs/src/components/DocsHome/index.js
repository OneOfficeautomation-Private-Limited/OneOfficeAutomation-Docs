// The docs home page (docs/index.mdx, written by scripts/generate.mjs with the data below): a slim header, the six
// categories (data/categories.json) each with its modules in order, and a learning path per role. Search is in the strip
// above every page; Reference (agent commands, error codes, product pages) is in the menu.
import React from 'react';
import Link from '@docusaurus/Link';
import { CatIcon } from '@site/src/components/DocsPrefs';

const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>;

export default function DocsHome({ data }) {
  const { version, lead, stats = [], categories = [], paths = [] } = data;
  return (
    <div className="docs-home">
      <header className="home-top">
        <div className="home-wrap">
          <p className="home-eyebrow">Documentation · {version}</p>
          <h1 id="home-title">Build, run and manage your automation</h1>
          <p className="home-lead">{lead}</p>
          <ul className="home-stats" aria-label="In these docs">
            {stats.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
      </header>

      <div className="home-wrap home-body">
        {categories.length > 0 && (
          <section aria-labelledby="home-cats">
            <h2 id="home-cats">Categories</h2>
            <p className="home-sub">Each category is a set of short modules, in the order to take them.</p>
            <ul className="home-cats">
              {categories.map((c) => (
                <li key={c.key} className={`home-cat dp-${c.color}`}>
                  <Link className="home-cat__head" to={c.to}>
                    <span className="dp-icon dp-icon--xs"><CatIcon name={c.icon} /></span>
                    <strong>{c.title}</strong>
                    <span className="home-cat__count">{c.modules.length}</span>
                  </Link>
                  <p className="home-cat__line">{c.line}</p>
                  <ol className="home-cat__mods">
                    {c.modules.map((m) => <li key={m.to}><Link to={m.to}>{m.title}</Link></li>)}
                  </ol>
                  <Link className="home-cat__open" to={c.to}>Open {c.title}<Arrow /></Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {paths.length > 0 && (
          <section aria-labelledby="home-paths" className="home-section">
            <h2 id="home-paths">Learning paths</h2>
            <p className="home-sub">The modules for your role, in order, with ticks for what you have done.</p>
            <ul className="home-paths">
              {paths.map((p) => (
                <li key={p.to}><Link to={p.to}><strong>{p.label}</strong><span>{p.text}</span><small>{p.count} modules</small></Link></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
