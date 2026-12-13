// A learning path (data/categories.json "paths", written by scripts/generate.mjs as paths/<role>.mdx): the modules a
// role needs, in order, across the categories. Ticks are kept in this browser only.
import React from 'react';
import Link from '@docusaurus/Link';
import { CatIcon, Text, fits, usePrefs } from '@site/src/components/DocsPrefs';

export default function PathPage({ data }) {
  const { role, steps, roleList, hosting } = data;
  const prefs = usePrefs();
  const shown = steps.filter((m) => fits(m, { role: '', hosting: prefs.hosting }));
  const done = shown.filter((m) => prefs.done.has(m.id)).length;
  const where = hosting.find((h) => h.key === prefs.hosting)?.label;
  return (
    <div className="dp-page dp-path">
      <header className="dp-head">
        <div className="dp-head__text">
          <p className="home-eyebrow dp-eyebrow">Learning path</p>
          <h1>{role.label}</h1>
          <p className="dp-lead">{role.text}. {shown.length} modules, in the order to take them{where ? ` (${where.toLowerCase()})` : ''}.</p>
        </div>
      </header>
      <div className="dp-progress" role="progressbar" aria-label="Done" aria-valuemin={0} aria-valuemax={shown.length} aria-valuenow={done}>
        <span style={{ width: `${shown.length ? Math.round((done / shown.length) * 100) : 0}%` }} />
      </div>
      <p className="dp-filter">{done} of {shown.length} done. Ticks are kept in this browser only.</p>
      <ol className="dp-path__list">
        {shown.map((m, i) => {
          const isDone = prefs.done.has(m.id);
          return (
            <li key={m.id} className={`dp-path__step dp-${m.color}${isDone ? ' is-done' : ''}`}>
              <span className="dp-n dp-n--lg">{i + 1}</span>
              <div className="dp-path__body">
                <p className="dp-path__cat"><span className="dp-icon dp-icon--sm"><CatIcon name={m.icon} /></span>{m.category}</p>
                <h2><Link to={m.to}>{m.title}</Link></h2>
                <p><Text>{m.what}</Text></p>
              </div>
              <label className="dp-done"><input type="checkbox" checked={isDone} onChange={() => prefs.toggleDone(m.id)} /> Done</label>
            </li>
          );
        })}
      </ol>
      <nav aria-label="Other learning paths" className="dp-others">
        <strong>Other paths:</strong>
        {roleList.filter((r) => r.key !== role.key).map((r) => <Link key={r.key} to={r.to}>{r.label}</Link>)}
      </nav>
    </div>
  );
}
