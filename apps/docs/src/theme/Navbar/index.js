// The shared portal frame (packages/portal-frame, look A, 12 Dec 2026) in place of Docusaurus' navbar: the rail with the
// person at the top left (from the sign-in service, /_sso/me), the site's name with More sites beside it, one tree of this
// site's own sections with an icon each (docusaurus.config.mjs, customFields.frameTree), Language, Sign out, Fold menu,
// a round fold button on the rail's edge; and the strip above the page with where you are, the search and Full screen.
// The logo and the legal links are in the page footer (src/theme/Footer).
// Same class names, words (text/<lang>.json) and look as frame.mjs on the other portals. The only links to another
// portal are in More sites. Fold / full screen are kept in the ooa_rail cookie, as frame.js does, and put on
// <html data-rail> (static/frame-rail.js sets it before the page is drawn; src/frame-docs.css has the frame's rules).
// On phones the rail folds into a bar; its menu button opens the tree and, on a page, the page list of its part.
import React, { useEffect, useState } from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useLocation } from '@docusaurus/router';
import { useAlternatePageUtils, useNavbarSecondaryMenu } from '@docusaurus/theme-common/internal';
import SearchBar from '@theme/SearchBar';
import { useWords } from '@site/src/components/ListPage';

const RAIL = ['open', 'folded', 'hidden'];
const initials = (name) => String(name ?? '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();

/** A choice shared by every subdomain, as frame.js keeps it: the cookie lives on .oneofficeautomation.com (or the host). */
function remember(name, value) {
  const domain = /(^|\.)oneofficeautomation\.com$/.test(window.location.hostname) ? '; domain=.oneofficeautomation.com' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax${domain}${window.location.protocol === 'https:' ? '; Secure' : ''}`;
}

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

/** open / folded / hidden: the server's HTML is drawn open; frame-rail.js and then this hook follow the cookie. */
function useRail() {
  const [rail, setRailState] = useState('open');
  useEffect(() => {
    const now = document.documentElement.getAttribute('data-rail');
    if (RAIL.includes(now)) setRailState(now);
  }, []);
  const setRail = (state) => {
    setRailState(state);
    document.documentElement.setAttribute('data-rail', state);
    remember('ooa_rail', state);
  };
  return [rail, setRail];
}

/** An icon of the frame (ICON in frame.mjs, passed in customFields.frame.icons). */
function Ico({ icons, name }) {
  return (
    <svg className="of-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icons[name] ?? icons.dot ?? '' }} />
  );
}

export default function Navbar() {
  const { siteConfig, i18n } = useDocusaurusContext();
  const { version, frameTree = [], frame = {} } = siteConfig.customFields;
  const icons = frame.icons ?? {};
  const I = ({ name }) => <Ico icons={icons} name={name} />;
  const t = useWords();
  // the staff-only site (docusaurus.internal.config.mjs) has its own home and name; the public site is per version
  const home = siteConfig.customFields.home ?? `/${version}/`;
  const siteLabel = siteConfig.customFields.siteLabel ?? t('site.docs');
  // a link to the other site: the public site shows "Internal" to staff only (/_sso/me says staff); the internal site always links back
  const { internalLink, backLink } = siteConfig.customFields;
  const { pathname } = useLocation();
  const me = usePerson();
  const otherSite = backLink ?? (me?.staff && internalLink ? internalLink : null);
  const [open, setOpen] = useState(false);
  const [rail, setRail] = useRail();
  const secondary = useNavbarSecondaryMenu();
  const { createUrl } = useAlternatePageUtils();
  useEffect(() => { setOpen(false); }, [pathname]);
  // as frame.js does on the other portals: with scripts on, the phone menu starts folded
  // (on the site's root element: Docusaurus rewrites the classes of <html> on every page)
  useEffect(() => { document.getElementById('__docusaurus')?.classList.add('of-js'); }, []);

  // menus built on <details> close on a click elsewhere or Escape; Escape also leaves full screen
  useEffect(() => {
    const pops = () => [...document.querySelectorAll('.of-rail .of-user, .of-rail .of-pop')];
    const onClick = (e) => { for (const d of pops()) if (d.open && !d.contains(e.target)) d.open = false; };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const openOne = pops().find((d) => d.open);
      if (openOne) { openOne.open = false; openOne.querySelector('summary')?.focus(); return; }
      if (document.documentElement.getAttribute('data-rail') === 'hidden') setRail('open');
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = (want) => setRail(rail === want ? 'open' : want);

  // the part of the site the page is in: the first path part after the version
  const first = pathname.startsWith(home) ? pathname.slice(home.length).split('/')[0] : '';
  const isHome = pathname === home || pathname === home.slice(0, -1);
  let current = null;
  for (const g of frameTree) for (const it of g.items) if (first && it.match.includes(first)) current = { group: g.group, it };
  const item = (to, label, icon, on) => (
    <Link className="of-item" to={to} title={label} aria-current={on ? 'page' : undefined}><I name={icon} /><span className="of-label">{label}</span></Link>
  );

  // the language menu: the site's locales (docusaurus.config.mjs i18n), each in its own name
  const locales = i18n.locales.map((code) => ({ code, label: i18n.localeConfigs[code]?.label ?? code }));
  const currentLang = locales.find((l) => l.code === i18n.currentLocale) ?? locales[0];

  return (
    <>
      <aside className="of-rail" aria-label={siteLabel} data-open={open ? '' : undefined}>
        <div className="of-top">
          <details className="of-user">
            <summary aria-label={t('frame.account')}>
              <span className="of-avatar" aria-hidden="true">{me ? initials(me.name) : ''}</span>
              <span className="of-who"><strong className="of-name">{me ? me.name : t('frame.signedIn')}</strong><span className="of-detail">{me?.detail ?? ''}</span></span>
              <I name="caret" />
            </summary>
            <div className="of-user-menu">
              <a href="https://oneofficeautomation.com/account"><I name="user" /><span>{t('frame.myAccount')}</span></a>
              <a className="of-link" href="/_sso/signout"><I name="out" /><span>{t('frame.signOut')}</span></a>
            </div>
          </details>
          <button type="button" className="of-menu-btn" aria-controls="of-nav" aria-expanded={open} aria-label={t('frame.menu')} onClick={() => setOpen(!open)}><I name="menu" /></button>
        </div>
        <div className="of-portal-row">
          <Link className="of-portal" to={home} title={siteLabel}><I name="portal" /><span className="of-label">{siteLabel}</span></Link>
          <details className="of-pop of-sites">
            <summary className="of-icon-btn" aria-label={t('frame.moreSites')} title={t('frame.moreSites')}><I name="sites" /></summary>
            <div className="of-pop-menu" role="menu" aria-label={t('frame.moreSites')}>
              <div className="of-pop-title">{t('frame.moreSites')}</div>
              {(frame.sites ?? []).map((s) => (s.key === 'docs'
                ? <Link role="menuitem" to={home} aria-current="page" key={s.key}>{t(s.labelKey)}<I name="check" /></Link>
                : <a role="menuitem" href={s.href} target="_blank" rel="noopener" key={s.key}>{t(s.labelKey)}<span className="of-sr"> ({t('frame.newTab')})</span></a>))}
              <hr />
              <a role="menuitem" href={frame.mainSite?.href} target="_blank" rel="noopener">{t('frame.mainSite')}<I name="ext" /><span className="of-sr"> ({t('frame.newTab')})</span></a>
            </div>
          </details>
        </div>
        <div className="of-nav" id="of-nav">
          <nav className="of-tree" aria-label={siteLabel}>
            {item(home, t('frame.home'), 'home', isHome)}
            {frameTree.map((g) => (
              <div className="of-group" key={g.group}>
                <div className="of-group-title" id={`of-g-${g.group.toLowerCase()}`}>{g.group}</div>
                <ul className="of-list" aria-labelledby={`of-g-${g.group.toLowerCase()}`}>
                  {g.items.map((it) => <li key={it.to}>{item(it.to, it.label, it.icon, current?.it === it)}</li>)}
                </ul>
              </div>
            ))}
            {otherSite ? (
              <div className="of-group">
                <ul className="of-list">
                  {/* a plain link: the other site is a separate build, so the router must not handle it */}
                  <li><a className="of-item" href={otherSite.href} title={otherSite.label} data-other-site=""><I name={otherSite.icon} /><span className="of-label">{otherSite.label}</span></a></li>
                </ul>
              </div>
            ) : null}
          </nav>
          {secondary.content ? <div className="of-pages">{secondary.content}</div> : null}
          <div className="of-foot">
            <details className="of-pop of-lang">
              <summary className="of-item" title={t('frame.language')}><I name="globe" /><span className="of-label">{currentLang.label}</span></summary>
              <div className="of-pop-menu of-pop-up" role="menu" aria-label={t('frame.language')}>
                <div className="of-pop-title">{t('frame.language')}</div>
                {locales.map((l) => (
                  <a role="menuitemradio" aria-checked={l.code === currentLang.code} href={createUrl({ locale: l.code, fullyQualified: false })} lang={l.code} data-lang={l.code} key={l.code}
                    onClick={() => remember('ooa_lang', l.code)}>{l.label}{l.code === currentLang.code ? <I name="check" /> : null}</a>
                ))}
                <p className="of-pop-note">{t('frame.languageNote')}</p>
              </div>
            </details>
            <a className="of-item" href="/_sso/signout" title={t('frame.signOut')}><I name="out" /><span className="of-label">{t('frame.signOut')}</span></a>
            <button type="button" className="of-item of-fold" aria-pressed={rail === 'folded'} title={t('frame.fold')} onClick={() => toggle('folded')}>
              <I name="fold" /><span className="of-label">{rail === 'folded' ? t('frame.unfold') : t('frame.fold')}</span>
            </button>
          </div>
        </div>
        <button type="button" className="of-edge" aria-pressed={rail === 'folded'} aria-label={rail === 'folded' ? t('frame.unfold') : t('frame.fold')}
          title={rail === 'folded' ? t('frame.unfold') : t('frame.fold')} onClick={() => toggle('folded')}><I name="chevL" /></button>
      </aside>
      {/* "navbar" too: Docusaurus measures the element with that class to keep headings clear of the sticky top */}
      <div className="of-strip navbar">
        <button type="button" className="of-show-menu" onClick={() => setRail('open')}><I name="unfold" /><span>{t('frame.showMenu')}</span></button>
        <nav className="of-crumbs" aria-label={t('frame.breadcrumb')}>
          <ol>
            <li>{isHome ? <span aria-current="page">{siteLabel}</span> : <Link to={home}>{siteLabel}</Link>}</li>
            {current && <li><span>{current.group}</span></li>}
            {current && <li><Link to={current.it.to}>{current.it.label}</Link></li>}
          </ol>
        </nav>
        <div className="of-search-docs"><SearchBar /></div>
        <button type="button" className="of-full" aria-pressed={rail === 'hidden'} onClick={() => toggle('hidden')}>
          <I name={rail === 'hidden' ? 'unfull' : 'full'} /><span className="of-full-label">{rail === 'hidden' ? t('frame.leaveFullScreen') : t('frame.fullScreen')}</span></button>
      </div>
    </>
  );
}
