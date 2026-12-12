// The shared portal frame (packages/portal-frame, look A, 12 Dec 2026) in place of Docusaurus' navbar: the rail with the
// person at the top left (from the sign-in service, /_sso/me), the site's name, one tree of this site's own sections
// (docusaurus.config.mjs, customFields.frameTree), sign out, the logo and the legal links; and the strip above the page
// with where you are and the search. Same class names and look as frame.mjs on the other portals. No links to another
// portal. On phones the rail folds into a bar; its menu button opens the tree and, on a page, the page list of its part.
import React, { useEffect, useState } from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useLocation } from '@docusaurus/router';
import { useNavbarSecondaryMenu } from '@docusaurus/theme-common/internal';
import SearchBar from '@theme/SearchBar';

const LEGAL = [['Privacy', 'https://oneofficeautomation.com/privacy'], ['Terms', 'https://oneofficeautomation.com/terms']];
const initials = (name) => String(name ?? '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();

const Ico = ({ d }) => (
  <svg className="of-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);
const ICON = {
  portal: '<rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M7 9h10M7 13h6"></path>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"></path>',
  out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"></path>',
};

/** Who is signed in, from the sign-in service in front of the site; "Signed in" until it answers (or locally). */
function usePerson() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    let live = true;
    fetch('/_sso/me', { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).then((p) => { if (live && p?.name) setMe(p); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return me;
}

export default function Navbar() {
  const { siteConfig } = useDocusaurusContext();
  const { version, frameTree = [] } = siteConfig.customFields;
  const home = `/${version}/`;
  const { pathname } = useLocation();
  const logo = useBaseUrl('/brand/logo.svg');
  const me = usePerson();
  const [open, setOpen] = useState(false);
  const secondary = useNavbarSecondaryMenu();
  useEffect(() => { setOpen(false); }, [pathname]);
  // as frame.js does on the other portals: with scripts on, the phone menu starts folded
  // (on the site's root element: Docusaurus rewrites the classes of <html> on every page)
  useEffect(() => { document.getElementById('__docusaurus')?.classList.add('of-js'); }, []);

  // the part of the site the page is in: the first path part after the version
  const first = pathname.startsWith(home) ? pathname.slice(home.length).split('/')[0] : '';
  const isHome = pathname === home || pathname === home.slice(0, -1);
  let current = null;
  for (const g of frameTree) for (const it of g.items) if (first && it.match.includes(first)) current = { group: g.group, it };
  const item = (to, label, on) => (
    <Link className="of-item" to={to} aria-current={on ? 'page' : undefined}>{label}</Link>
  );

  return (
    <>
      <aside className="of-rail" aria-label="Docs" data-open={open ? '' : undefined}>
        <div className="of-top">
          <details className="of-user">
            <summary aria-label="Your account">
              <span className="of-avatar" aria-hidden="true">{me ? initials(me.name) : ''}</span>
              <span className="of-who"><strong className="of-name">{me ? me.name : 'Signed in'}</strong><span className="of-detail">{me?.detail ?? ''}</span></span>
              <svg className="of-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </summary>
            <div className="of-user-menu">
              <a href="https://oneofficeautomation.com/account">My account</a>
              <a className="of-link" href="/_sso/signout">Sign out</a>
            </div>
          </details>
          <button type="button" className="of-menu-btn" aria-controls="of-nav" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}><Ico d={ICON.menu} /></button>
        </div>
        <Link className="of-portal" to={home}><Ico d={ICON.portal} /><span>Docs</span></Link>
        <div className="of-nav" id="of-nav">
          <nav className="of-tree" aria-label="Docs">
            {item(home, 'Home', isHome)}
            {frameTree.map((g) => (
              <div className="of-group" key={g.group}>
                <div className="of-group-title" id={`of-g-${g.group.toLowerCase()}`}>{g.group}</div>
                <ul className="of-list" aria-labelledby={`of-g-${g.group.toLowerCase()}`}>
                  {g.items.map((it) => <li key={it.to}>{item(it.to, it.label, current?.it === it)}</li>)}
                </ul>
              </div>
            ))}
          </nav>
          {secondary.content ? <div className="of-pages">{secondary.content}</div> : null}
          <div className="of-foot">
            <a className="of-item" href="/_sso/signout"><Ico d={ICON.out} /><span>Sign out</span></a>
            <div className="of-legal">
              <img className="of-logo" src={logo} alt="ONEOFFICEAUTOMATION" width="49" height="30" />
              {LEGAL.map(([t, u]) => <a key={u} href={u}>{t}</a>)}
            </div>
          </div>
        </div>
      </aside>
      {/* "navbar" too: Docusaurus measures the element with that class to keep headings clear of the sticky top */}
      <div className="of-strip navbar">
        <nav className="of-crumbs" aria-label="Breadcrumb">
          <ol>
            <li>{isHome ? <span aria-current="page">Docs</span> : <Link to={home}>Docs</Link>}</li>
            {current && <li><span>{current.group}</span></li>}
            {current && <li><Link to={current.it.to}>{current.it.label}</Link></li>}
          </ol>
        </nav>
        <div className="of-search-docs"><SearchBar /></div>
      </div>
    </>
  );
}
