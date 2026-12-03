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
