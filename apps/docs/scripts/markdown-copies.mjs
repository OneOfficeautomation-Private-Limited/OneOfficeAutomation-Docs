// After `docusaurus build`: a plain Markdown copy of every page beside its HTML (/<version>/<page>.md), the categories
// as Markdown, and /llms.txt, the index AI tools and assistants read (One Chat included). Nothing here is new content:
// it is the same pages, without the site around them. Run: node scripts/markdown-copies.mjs <build dir>
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(fileURLToPath(new URL('..', import.meta.url)));
const stripNum = (n) => n.replace(/^\d+-/, '');
/** "user-guide/01-getting-started.md" -> "user-guide/getting-started"; a folder's index -> the folder. */
export const urlOfDoc = (rel) => rel.replace(/\.mdx?$/, '').split('/').map(stripNum).join('/').replace(/(^|\/)(index|readme)$/i, '');

/** The front matter (title, slug) and the text after it. */
export function split(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n+/);
  if (!m) return { fields: {}, body: md };
  const fields = {};
  for (const line of m[1].split('\n')) {
    const f = line.match(/^(\w+): (.*)$/);
    if (f) fields[f[1]] = f[2].startsWith('"') ? JSON.parse(f[2]) : f[2];
  }
  return { fields, body: md.slice(m[0].length) };
}

/** Links between pages point at the copies: numbers dropped, index pages as their folder, .mdx as .md. */
export function copyLinks(body) {
  return body.replace(/\]\((?!https?:|#|\/|mailto:)([^)\s#]+\.mdx?)(#[^)\s]*)?\)/g, (_, path, hash = '') => {
    const parts = path.split('/').map(stripNum);
    let to = parts.join('/').replace(/\.mdx?$/, '');
    to = to.replace(/\/(index|readme)$/i, '');
    return `](${to}.md${hash})`;
  });
}

/** The categories as Markdown: each module with what it is, who for, its steps and links. */
export function categoryMarkdown(c, roles, hosting) {
  const name = (list, k) => list.find((x) => x.key === k)?.label ?? k;
  const lines = [`# ${c.title}`, '', c.line, ''];
  c.modules.forEach((m, i) => {
    lines.push(`## ${i + 1}. ${m.title}`, '', m.what, '', `For: ${m.who.map((w) => name(roles, w)).join(', ')}${m.hosting === 'both' ? '' : ` (${name(hosting, m.hosting).toLowerCase()})`}`, '');
    m.steps.forEach((s, j) => lines.push(`${j + 1}. ${s}`));
    lines.push('');
    if (m.links.length) lines.push(`Go deeper: ${m.links.map((l) => `[${l.label}](${l.to})`).join(' · ')}`, '');
  });
  return `${lines.join('\n')}\n`;
}

export function writeCopies({ dist, docs = join(APP, 'docs'), base = process.env.DOCS_URL ?? 'https://docs.oneofficeautomation.com' }) {
  const { version } = JSON.parse(readFileSync(join(APP, 'help-keys.json'), 'utf8'));
  const out = join(dist, version);
  const pages = [];
  const walk = (dir, rel) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { walk(join(dir, e.name), `${rel}${e.name}/`); continue; }
      if (!e.name.endsWith('.md')) continue;   // .mdx pages are drawn by components: the categories are written below
      const { fields, body } = split(readFileSync(join(dir, e.name), 'utf8'));
      const url = fields.slug ? fields.slug.replace(/^\//, '') : urlOfDoc(`${rel}${e.name}`);
      if (!url) continue;
      const file = join(out, `${url}.md`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `# ${fields.title ?? url}\n\n${copyLinks(body)}`);
      pages.push({ url, title: fields.title ?? url, description: fields.description ?? '' });
    }
  };
  walk(docs, '');

  const catsFile = join(APP, 'categories.generated.json');
  const cats = existsSync(catsFile) ? JSON.parse(readFileSync(catsFile, 'utf8')) : null;
  const catPages = [];
  if (cats) {
    // the module links in the generated data are site addresses (/<version>/...): point them at the copies
    // (a list page such as Agent commands has no copy: its link stays the page's address)
    const copied = new Set(pages.map((p) => p.url));
    const toCopy = (to) => {
      const [path, hash] = to.split('#');
      const url = path.replace(/^\/[^/]+\//, '');
      return copied.has(url) ? `${base}/latest/${url}.md${hash ? `#${hash}` : ''}` : `${base}/latest/${url}${hash ? `#${hash}` : ''}`;
    };
    for (const c of cats.categories) {
      const full = JSON.parse(readFileSync(join(docs, c.key, 'index.mdx'), 'utf8').match(/data=\{(.*)\} \/>\n?$/s)[1]).category;
      const md = categoryMarkdown({ ...full, modules: full.modules.map((m) => ({ ...m, links: m.links.map((l) => ({ ...l, to: toCopy(l.to) })) })) }, cats.roles, cats.hosting);
      writeFileSync(join(out, `${c.key}.md`), md);
      catPages.push({ url: c.key, title: c.title, description: c.line });
    }
  }

  // llms.txt (https://llmstxt.org): the site, then each part with its pages; /latest/ always names the newest version
  const at = (url) => `${base}/latest/${url}.md`;
  const group = (prefix) => pages.filter((p) => p.url.startsWith(prefix)).sort((a, b) => a.url.localeCompare(b.url));
  const list = (ps) => ps.map((p) => `- [${p.title}](${at(p.url)})${p.description ? `: ${p.description}` : ''}`).join('\n');
  const txt = [
    '# ONEOFFICEAUTOMATION documentation',
    '',
    `> Guides and reference for One CommandCenter, OneAgentStudio and OneRunner ${version}: how to install, build, run, govern and monitor automation, and how to use the OneOfficeAutomation portals. Every page is also plain Markdown: the page address with .md.`,
    '',
    '## Categories',
    '',
    list(catPages),
    '',
    '## User guide',
    '',
    list(group('user-guide/')),
    '',
    '## Install and operate',
    '',
    list([...group('infrastructure/'), ...group('reference/')]),
    '',
    '## OneOfficeAutomation Portals',
    '',
    list(group('portals/')),
    '',
    '## Optional',
    '',
    `- [Agent commands](${base}/latest/commands): every command agents can use; each command page has a .md copy`,
    `- [Error codes](${base}/latest/errors): every error code; each error page has a .md copy`,
    `- [Product pages](${base}/latest/pages): one page for each screen, dialog and setting`,
    '',
  ].join('\n');
  writeFileSync(join(dist, 'llms.txt'), txt);
  return { pages: pages.length, categories: catPages.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = writeCopies({ dist: resolve(process.argv[2] ?? 'dist') });
  console.log(`Markdown copies: ${r.pages} pages and ${r.categories} categories; llms.txt written.`);
}
