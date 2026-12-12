// docs.oneofficeautomation.com/internal/: the staff-only section. A separate site with its own pages, scripts and
// search index, all under /internal/, so nothing of it is in the public site's files or search. The pages come from
// the private Handbook (scripts/internal.mjs copies them into ./internal, which is gitignored; this repo is public).
// The Docs sign-in service lets /internal/ through only for Employee sign-in (staff + two-step); see
// deploy/vps/sso-gate/server.mjs. Build: npm run build:internal (after scripts/internal.mjs).
// Same look and frame as the public site (src/theme, packages/portal-frame); English only; no sitemap; noindex.
import { existsSync, readFileSync } from 'node:fs';
import { themes } from 'prism-react-renderer';
import { ICON, MAIN_SITE, SITES } from '../../packages/portal-frame/frame.mjs';
import { frameText } from '../../packages/portal-frame/text.mjs';

const TREE_FILE = new URL('./internal-tree.json', import.meta.url);
if (!existsSync(new URL('./internal/', import.meta.url)) || !existsSync(TREE_FILE)) {
  throw new Error('No internal pages: run scripts/internal.mjs --handbook <Handbook checkout> first');
}
const ICONS_BY_SECTION = ['home', 'file', 'server', 'grid', 'book', 'key', 'alert', 'list'];
const tree = JSON.parse(readFileSync(TREE_FILE, 'utf8'));
// the overview is the site's home (the rail's Home entry), so the tree lists the other sections
const FRAME_TREE = [{ group: 'Internal', items: tree.filter((t) => t.match.length).map((t, i) => ({ ...t, icon: ICONS_BY_SECTION[i + 1] ?? 'dot' })) }];

const codeTheme = {
  plain: { color: '#e8ecf8', backgroundColor: '#172048' },
  styles: themes.vsDark.styles,
};

/** @type {import('@docusaurus/types').Config} */
export default {
  title: 'ONEOFFICEAUTOMATION internal docs',
  tagline: 'Staff only',
  url: process.env.DOCS_URL ?? 'https://docs.oneofficeautomation.com',
  baseUrl: '/internal/',
  trailingSlash: false,
  favicon: 'brand/favicon.svg',
  noIndex: true,
  customFields: {
    version: 'internal',
    home: '/internal/',
    siteLabel: 'Internal docs',
    frameTree: FRAME_TREE,
    frame: { icons: ICON, sites: SITES.map((s) => ({ key: s.key, labelKey: s.labelKey, href: s.href })), mainSite: { href: MAIN_SITE.href } },
    frameWords: { en: frameText('en') },
    backLink: { href: '/latest/', label: 'Public docs', icon: 'book' },
  },
  // Handbook pages link to each other and sometimes to files that are not published (CSV lists, scripts): warn only
  onBrokenLinks: 'warn',
  onBrokenAnchors: 'warn',
  markdown: { format: 'detect', hooks: { onBrokenMarkdownLinks: 'warn' } },
  i18n: { defaultLocale: 'en', locales: ['en'] },
  headTags: [
    { tagName: 'script', attributes: { src: '/frame-rail.js' } },
    { tagName: 'meta', attributes: { name: 'theme-color', content: '#1F2A5C' } },
  ],
  presets: [
    ['classic', {
      docs: {
        path: 'internal',
        routeBasePath: '/',
        showLastUpdateTime: false,
        breadcrumbs: true,
      },
      blog: false,
      pages: false,
      sitemap: false,
      theme: { customCss: ['./src/brand-tokens.css', '../../packages/portal-frame/frame.css', '../../packages/portal-frame/kit.css', './src/frame-docs.css', './src/custom.css'] },
    }],
  ],
  themes: [
    ['@easyops-cn/docusaurus-search-local', {
      hashed: true,
      indexDocs: true,
      indexBlog: false,
      indexPages: false,
      docsRouteBasePath: '/',
      language: ['en'],
      highlightSearchTermsOnTargetPage: false,
      searchResultLimits: 10,
      explicitSearchResultPath: true,
    }],
  ],
  themeConfig: {
    colorMode: { defaultMode: 'light', disableSwitch: true, respectPrefersColorScheme: false },
    navbar: { title: 'Internal docs', logo: { alt: 'ONEOFFICEAUTOMATION', src: 'brand/logo.svg', href: '/', width: 65, height: 40 }, items: [] },
    footer: { style: 'dark' },
    tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
    prism: { theme: codeTheme, additionalLanguages: ['powershell', 'bash', 'json'] },
  },
};
