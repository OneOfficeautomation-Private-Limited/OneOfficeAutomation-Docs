// A category of the docs portal (data/categories.json, written by scripts/generate.mjs as <category>/index.mdx): its
// modules, each with what it is, who it is for, the steps and where to go deeper. The reader's role and hosting choice
// (menu) show only the modules that fit; "Show all" shows the rest. "Save as PDF" prints the category (print styles in
// src/custom.css keep only the modules).
import React, { useState } from 'react';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import { CatIcon, Text, fits, usePrefs } from '@site/src/components/DocsPrefs';

export default function CategoryPage({ data }) {
  const { category: c, roles, hosting, next } = data;
  const prefs = usePrefs();
  // Module anchors are drawn here, not by Markdown headings: tell the build's link check they exist.
  const links = useBrokenLinks();
  c.modules.forEach((m) => links.collectAnchor(m.id));
  const [all, setAll] = useState(false);
  const label = (list, key) => list.find((x) => x.key === key)?.label ?? key;
  const chosen = Boolean(prefs.role || prefs.hosting);
  const shown = all || !chosen ? c.modules : c.modules.filter((m) => fits(m, prefs));
  const hidden = c.modules.length - shown.length;
  const choice = [prefs.role && label(roles, prefs.role), prefs.hosting && label(hosting, prefs.hosting)].filter(Boolean).join(', ');
  return (
    <div className={`dp-page dp-${c.color}`}>
      <header className="dp-head">
        <span className="dp-icon dp-icon--sm"><CatIcon name={c.icon} /></span>
        <div className="dp-head__text">
          <h1>{c.title}</h1>
          <p className="dp-lead">{c.line}</p>
        </div>
        <button type="button" className="home-btn home-btn--secondary dp-print" onClick={() => window.print()}>Save as PDF</button>
      </header>

      {shown.length > 0 && <nav aria-label={`${c.title}: modules`}>
        <ol className="dp-chips">
          {shown.map((m, i) => <li key={m.id}><a href={`#${m.id}`}><span className="dp-n">{i + 1}</span>{m.title}</a></li>)}
        </ol>
      </nav>}
      {chosen && (
        <p className="dp-filter" role="status">
          {all ? 'Showing every module.' : shown.length ? `Showing the modules for: ${choice}.` : `None of these modules is for: ${choice}.`}
          {hidden > 0 || all ? <button type="button" className="dp-link" onClick={() => setAll(!all)}>{all ? 'Show only mine' : `Show all (${hidden} more)`}</button> : null}
        </p>
      )}

      <div className="dp-modules">
        {shown.map((m, i) => (
          <article className="dp-module" id={m.id} key={m.id}>
            <div className="dp-module__head">
              <span className="dp-n dp-n--lg">{i + 1}</span>
              <h2>{m.title}</h2>
              <span className="dp-tags">
                {m.who.map((w) => <span className="dp-tag" key={w}>{label(roles, w)}</span>)}
                {m.hosting !== 'both' && <span className="dp-tag dp-tag--host">{label(hosting, m.hosting)}</span>}
              </span>
            </div>
            <p><Text>{m.what}</Text></p>
            <div className="dp-steps">
              <h3>Steps</h3>
              <ol>{m.steps.map((s) => <li key={s}><Text>{s}</Text></li>)}</ol>
            </div>
            {m.links.length > 0 && (
              <p className="dp-more"><strong>Go deeper:</strong>{m.links.map((l) => <Link key={l.to} to={l.to}>{l.label}</Link>)}</p>
            )}
          </article>
        ))}
      </div>
      {next && <p className="dp-next"><Link className="home-btn" to={next.to}>Next: {next.title}</Link></p>}
    </div>
  );
}
