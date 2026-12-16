// Where a Help link of the product goes. The product links every Docs and Video by key to
// /go?k=<key>&v=<product version>&kind=doc|video[&t=<what it is called on screen>]; /go (go.js) loads the table the
// build made (scripts/links.mjs: help-keys.json plus links/links.json) and calls resolve(). The same file is the
// browser's /go/resolve.js and what test/links.test.mjs checks, so it uses nothing but plain JavaScript.
//
// Answer: { go: <address> } to open, or { soon: true, kind, name, home, search } for the "Coming soon" page.
// Only two kinds of address are ever opened: a path on this site, or an https address written in the table.

const KEY = /^[a-z]+:[A-Za-z0-9._\-/]{1,200}$/;
const HTTPS = /^https:\/\/[^\s"'<>\\]+$/;
const PATH = /^[A-Za-z0-9._\-/]+(#[A-Za-z0-9._\-]+)?$/;
const VERSION = /^[0-9][0-9A-Za-z.\-]{0,40}$/;

/**
 * An https address with {v} (the Help menu's Release notes, G3): the product's version put in; with no usable
 * version, the part from the # that holds {v} is left out, so the page opens at its top (the latest release).
 */
export function withVersion(to, v) {
  if (!to.includes('{v}')) return to;
  if (typeof v === 'string' && VERSION.test(v)) return to.split('{v}').join(v);
  const hash = to.indexOf('#');
  return hash >= 0 && to.indexOf('{v}') > hash ? to.slice(0, hash) : to.split('{v}').join('');
}

/** A readable name for a key when the table and the product give none: "page:runner-machines" -> "Runner machines". */
export function nameOf(key) {
  const rest = String(key ?? '').replace(/^[a-z]+:/, '').split('/').pop() ?? '';
  const words = rest.replace(/[._\-]+/g, ' ').trim();
  return words ? words[0].toUpperCase() + words.slice(1) : 'This page';
}

/** What the product says the item is called (&t=), cut down to a short plain line; shown as text, never as HTML. */
export function cleanTitle(t) {
  const s = String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  return s.length > 80 ? s.slice(0, 79) + '…' : s;
}

export function resolve({ key, kind, v, title, table }) {
  const k = String(key ?? '');
  const what = kind === 'video' ? 'video' : 'doc';
  const t = table ?? {};
  const version = typeof t.version === 'string' && PATH.test(t.version) ? t.version : null;
  // this site holds one version; any other (a development build's 1.0.0-dev, an older release) reads the latest
  const base = version && v === version ? `/${version}` : '/latest';
  const known = KEY.test(k);
  const name = (known && t.names && typeof t.names[k] === 'string' && cleanTitle(t.names[k])) || cleanTitle(title) || (known ? nameOf(k) : 'This page');
  const soon = { soon: true, kind: what, name, home: `${base}/`, search: `${base}/search?q=${encodeURIComponent(name)}` };
  if (!known) return soon;
  // a docs page that exists but is not ready yet (a video with no address is "coming soon" by itself)
  if (what === 'doc' && Array.isArray(t.comingSoon) && t.comingSoon.includes(k)) return soon;
  const to = what === 'video' ? t.videos?.[k] : t.docs?.[k];
  if (typeof to !== 'string' || !to) return soon;
  if (HTTPS.test(to)) { const at = withVersion(to, v); return HTTPS.test(at) ? { go: at } : soon; }
  if (what === 'doc' && PATH.test(to) && !to.split('/').includes('..')) return { go: `${base}/${to.replace(/^\/+/, '')}` };
  return soon;
}
