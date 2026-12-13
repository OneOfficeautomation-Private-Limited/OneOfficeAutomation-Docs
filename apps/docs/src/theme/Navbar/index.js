// The shared portal frame (packages/portal-frame, look A, 12 Dec 2026) in place of Docusaurus' navbar: the rail with the
// person at the top left (from the sign-in service, /_sso/me), the site's name with More sites beside it, one tree of this
// site's own sections with an icon each (docusaurus.config.mjs, customFields.frameTree), Language, Sign out, one round
// fold button half way down the rail's edge, the edge itself dragged to make the menu wider or narrower (cookie
// ooa_rail_w, as frame.js); and the strip above the page with where you are, the search and Full screen.
// The logo and the legal links are in the page footer (src/theme/Footer).
// Same class names, words (text/<lang>.json) and look as frame.mjs on the other portals. The only links to another
// portal are in More sites. Fold / full screen are kept in the ooa_rail cookie, as frame.js does, and put on
// <html data-rail> (static/frame-rail.js sets it before the page is drawn; src/frame-docs.css has the frame's rules).
// On phones the rail folds into a bar; its menu button opens the tree and, on a page, the page list of its part.
// Docs only: the reader's choices (role, where One CommandCenter runs) above the tree, and the categories
// (data/categories.json) with their modules, filtered by those choices; the current category is open.
import React, { useEffect, useState } from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useLocation } from '@docusaurus/router';
import { useAlternatePageUtils, useNavbarSecondaryMenu } from '@docusaurus/theme-common/internal';
import SearchBar from '@theme/SearchBar';
import { useWords } from '@site/src/components/ListPage';
import { CatIcon, fits, usePrefs } from '@site/src/components/DocsPrefs';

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

/** The menu's width (px), dragged on the line between the menu and the page. Kept in ooa_rail_w for every subdomain;
 *  static/frame-rail.js sets --of-rail-w from it before the page is drawn. */
function useRailWidth(RAIL_WIDTH) {
  const [width, setWidthState] = useState(RAIL_WIDTH.normal);
  useEffect(() => {
    const now = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--of-rail-w'), 10);
    if (now) setWidthState(now);
  }, []);
  const setWidth = (w, keep) => {
    const v = Math.max(RAIL_WIDTH.min, Math.min(RAIL_WIDTH.max, Math.round(w)));
    setWidthState(v);
    document.documentElement.style.setProperty('--of-rail-w', `${v}px`);
    if (keep) remember('ooa_rail_w', v);
    return v;
  };
  return [width, setWidth];
}

/** An icon of the frame (ICON in frame.mjs, passed in customFields.frame.icons). */
function Ico({ icons, name }) {
  return (
    <svg className="of-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icons[name] ?? icons.dot ?? '' }} />
  );
}

// a long first word ("OneOfficeAutomation Portals") may break after "OneOffice" when the menu is narrow
const breakable = (label) => label.split(/(?<=OneOffice)(?=Automation)/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

export default function Navbar() {
  const { siteConfig, i18n } = useDocusaurusContext();
  const { version, frameTree = [], frame = {}, prefs: choices = null } = siteConfig.customFields;
  const prefs = usePrefs();
  const [opened, setOpened] = useState({});
  const icons = frame.icons ?? {};
  const I = ({ name }) => <Ico icons={icons} name={name} />;
  const t = useWords();
  const home = `/${version}/`;
  const { pathname, hash } = useLocation();
  const me = usePerson();
  const [open, setOpen] = useState(false);
  const [rail, setRail] = useRail();
  const RAIL_WIDTH = frame.railWidth ?? { min: 180, max: 400, normal: 252, fold: 120 };
  const [width, setWidth] = useRailWidth(RAIL_WIDTH);
  const secondary = useNavbarSecondaryMenu();
  const { createUrl } = useAlternatePageUtils();
  useEffect(() => { setOpen(false); }, [pathname]);
  // as frame.js does on the other portals: with scripts on, the phone menu starts folded
  // (on the site's root element: Docusaurus rewrites the classes of <html> on every page)
  useEffect(() => { document.getElementById('__docusaurus')?.classList.add('of-js'); }, []);

  // menus built on <details> close on a click elsewhere or Escape; Escape also leaves full screen
  useEffect(() => {
    const pops = () => Array.from(document.querySelectorAll('.of-rail .of-user, .of-rail .of-pop'));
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

  // the line between the menu and the page: drag to resize, far left to fold (and out again to open), double-click for
  // the normal width, arrow keys 16 px, Enter folds or opens; as frame.js does on the other portals
  const drag = React.useRef(null);
  const showRail = (state) => document.documentElement.setAttribute('data-rail', state);
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    drag.current = { moved: false, state: rail, width };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    document.documentElement.classList.add('of-resizing');
    e.preventDefault();
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    d.moved = true;
    const x = e.clientX - e.currentTarget.parentElement.getBoundingClientRect().left;
    if (x < RAIL_WIDTH.fold) { d.state = 'folded'; showRail('folded'); return; }
    d.state = 'open'; showRail('open');
    d.width = setWidth(x, false);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    document.documentElement.classList.remove('of-resizing');
    if (!d || !d.moved) return;
    setRail(d.state);
    if (d.state === 'open') setWidth(d.width, true);
  };
  const onKeyDown = (e) => {
    const k = e.key;
    if (k === 'Enter' || k === ' ') { e.preventDefault(); toggle('folded'); return; }
    let step = k === 'ArrowRight' ? 16 : k === 'ArrowLeft' ? -16 : 0;
    if (k === 'Home') step = RAIL_WIDTH.min - width;
    if (k === 'End') step = RAIL_WIDTH.max - width;
    if (!step) return;
    e.preventDefault();
    if (rail === 'folded') { if (step > 0) setRail('open'); return; }
    if (k === 'ArrowLeft' && width <= RAIL_WIDTH.min) { setRail('folded'); return; }
    setWidth(width + step, true);
  };

  // the part of the site the page is in: the first path part after the version
  const first = pathname.startsWith(home) ? pathname.slice(home.length).split('/')[0] : '';
  const isHome = pathname === home || pathname === home.slice(0, -1);
  let current = null;
  for (const g of frameTree) for (const it of g.items) if (first && it.match.includes(first)) current = { group: g.group, it };
  const item = (to, label, icon, on) => (
    <Link className="of-item" to={to} title={label} aria-current={on ? 'page' : undefined}><I name={icon} /><span className="of-label">{label}</span></Link>
  );

  // a category: its own icon, the number of modules that fit the reader's choices, and those modules under it (open
  // for the current category, or when the reader opens it)
  const category = (it) => {
    const mods = it.modules.filter((m) => fits(m, prefs));
    const here = current?.it === it;
    const isOpen = opened[it.to] ?? here;
    return (
      <div className={`dp-cat dp-${it.color}`}>
        <div className="dp-cat__row">
          <Link className="of-item" to={it.to} title={it.label} aria-current={here && !hash ? 'page' : undefined}>
            <span className="dp-cat__icon"><CatIcon name={it.catIcon} /></span><span className="of-label">{breakable(it.label)}</span>
          </Link>
          <button type="button" className="dp-cat__toggle" aria-expanded={isOpen} aria-label={`${it.label}: ${isOpen ? 'hide' : 'show'} modules`}
            onClick={() => setOpened({ ...opened, [it.to]: !isOpen })}>
            <span className="dp-cat__count">{mods.length}</span><I name="caret" />
          </button>
        </div>
        {isOpen && (
          <ul className="of-list dp-cat__mods">
            {mods.map((m) => (
              <li key={m.id}><Link className="of-item" to={m.to} aria-current={here && hash === `#${m.id}` ? 'location' : undefined}><span className="of-label">{m.title}</span></Link></li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  // the language menu: the site's locales (docusaurus.config.mjs i18n), each in its own name
  const locales = i18n.locales.map((code) => ({ code, label: i18n.localeConfigs[code]?.label ?? code }));
  const currentLang = locales.find((l) => l.code === i18n.currentLocale) ?? locales[0];

  return (
    <>
      <aside className="of-rail" id="of-rail" aria-label={t('site.docs')} data-open={open ? '' : undefined}>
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
          <Link className="of-portal" to={home} title={t('site.docs')}><I name="portal" /><span className="of-label">{t('site.docs')}</span></Link>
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
          {choices && (
            <div className="dp-prefs" role="group" aria-label="Show what fits you">
              <label htmlFor="dp-role">I am</label>
              <select id="dp-role" value={prefs.role} onChange={(e) => prefs.setRole(e.target.value)}>
                <option value="">Anyone (every module)</option>
                {choices.roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
              <label htmlFor="dp-hosting">One CommandCenter</label>
              <select id="dp-hosting" value={prefs.hosting} onChange={(e) => prefs.setHosting(e.target.value)}>
                <option value="">Either</option>
                {choices.hosting.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}
              </select>
              <span className="dp-prefs__version">Version {version}</span>
            </div>
          )}
          <nav className="of-tree" aria-label={t('site.docs')}>
            {item(home, t('frame.home'), 'home', isHome)}
            {frameTree.map((g) => (
              <div className="of-group" key={g.group}>
                <div className="of-group-title" id={`of-g-${g.group.toLowerCase()}`}>{g.group}</div>
                <ul className="of-list" aria-labelledby={`of-g-${g.group.toLowerCase()}`}>
                  {g.items.map((it) => (it.modules ? <li key={it.to}>{category(it)}</li> : <li key={it.to}>{item(it.to, it.label, it.icon, current?.it === it)}</li>))}
                </ul>
              </div>
            ))}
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
          </div>
        </div>
        <button type="button" className="of-edge" aria-pressed={rail === 'folded'} aria-label={rail === 'folded' ? t('frame.unfold') : t('frame.fold')}
          title={rail === 'folded' ? t('frame.unfold') : t('frame.fold')} onClick={() => toggle('folded')}><I name="chevL" /></button>
        <div className="of-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-controls="of-rail" aria-valuemin={RAIL_WIDTH.min}
          aria-valuemax={RAIL_WIDTH.max} aria-valuenow={width} aria-label={t('frame.resize')} title={t('frame.resizeTip')}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
          onDoubleClick={() => { setWidth(RAIL_WIDTH.normal, true); if (rail !== 'open') setRail('open'); }} onKeyDown={onKeyDown} />
      </aside>
      {/* "navbar" too: Docusaurus measures the element with that class to keep headings clear of the sticky top */}
      <div className="of-strip navbar">
        <button type="button" className="of-show-menu" onClick={() => setRail('open')}><I name="unfold" /><span>{t('frame.showMenu')}</span></button>
        <nav className="of-crumbs" aria-label={t('frame.breadcrumb')}>
          <ol>
            <li>{isHome ? <span aria-current="page">{t('site.docs')}</span> : <Link to={home}>{t('site.docs')}</Link>}</li>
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
