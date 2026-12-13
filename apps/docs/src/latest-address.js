// /latest/... is a link (on the server) to the newest version's folder, so the page that arrives was built for
// /<version>/... . Before React starts, show the version's own address; otherwise the router does not find the page
// and the content disappears after loading. Runs once, at load, in the browser only.
import siteConfig from '@generated/docusaurus.config';

const version = siteConfig.customFields?.version;
if (typeof window !== 'undefined' && version) {
  const { pathname, search, hash } = window.location;
  if (pathname === '/latest' || pathname.startsWith('/latest/')) {
    window.history.replaceState(window.history.state, '', `/${version}${pathname.slice('/latest'.length)}${search}${hash}`);
  }
}

// Another version's address (/0.2.0/pages/licenses, or a development build's /1.0.0-dev/...): this site holds one
// version, so nginx answers with the 404 page; open the same page in this version instead of "Page not found".
const OTHER = /^\/(\d+\.\d+\.\d+(?:[-.][0-9A-Za-z.-]+)?)(\/.*)?$/;
if (typeof window !== 'undefined' && version) {
  const m = window.location.pathname.match(OTHER);
  if (m && m[1] !== version) window.location.replace(`/latest${m[2] ?? '/'}${window.location.search}${window.location.hash}`);
}
