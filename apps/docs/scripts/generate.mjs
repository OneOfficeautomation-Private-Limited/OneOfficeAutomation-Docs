// Generates the docs site's content for one product version from a checkout of OneOfficeAutomation-Platform.
//   node scripts/generate.mjs --platform <Platform checkout> [--ref <git tag or branch for links>] [--out docs]
// Writes: the guides (user guide, installation and operations, command line), one page for every Help key the product
// shows (pages, dialogs, Settings sections, Create items, Studio and Document Automation tabs), one page per command
// and per error code, the sidebars (sidebars.generated.json) and help-keys.json (every key and its address) that
// scripts/check-help.mjs checks after the build. Hand-written pages in content/<same path>.md replace generated ones.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectUiKeys, commandKey, helpPath } from './lib/helpkeys.mjs';
import { readCommands, readErrors } from './lib/catalog.mjs';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLATFORM_REPO = 'https://github.com/OneOfficeautomation-Private-Limited/OneOfficeAutomation-Platform';

/** Guides taken from the Platform repo's docs folder: [source folder or file, output folder, sidebar label]. */
export const GUIDES = [
  ['user-guide', 'user-guide', 'User guide'],
  ['infrastructure', 'infrastructure', 'Install and operate'],
  ['reference/cli.md', 'reference', 'Command line (ooa)'],
];

// ---------- small helpers ----------
const yaml = (s) => JSON.stringify(String(s));
/** Text for Markdown (CommonMark): no HTML, no stray table bars. */
/** Text for Markdown (CommonMark): no HTML, no directives (":mm") and no automatic links ("http://host:port");
 * `code spans` are kept as they are. */
export const mdText = (s) => String(s ?? '').split(/(`[^`]*`)/).map((part, i) => (i % 2 ? part
  : part.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/:(?=[A-Za-z/])/g, '\\:').replace(/\bwww\./g, 'www\\.'))).join('');
const cell = (s) => mdText(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
/** The heading id Docusaurus gives (github-slugger). */
export const headingId = (t) => t.toLowerCase().replace(/[`*_~]/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
const stripNum = (n) => n.replace(/^\d+-/, '');

function front(fields) {
  // Docusaurus 3.10 copies front matter into JavaScript without escaping a backslash ("DOMAIN\user" breaks the build):
  // a description with one is left out (the page text still has it), and a title shows ∖ instead.
  if (typeof fields.description === 'string' && fields.description.includes('\\')) delete fields.description;
  if (typeof fields.title === 'string') fields.title = fields.title.replace(/\\/g, '∖');
  const lines = Object.entries(fields).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${k}: ${typeof v === 'string' ? yaml(v) : v}`);
  return `---\n${lines.join('\n')}\n---\n\n`;
}

function write(out, path, text) {
  // an explicit address for every generated page: a file named like its folder would otherwise become the folder's page
  const slug = path === 'index' ? '/' : `/${path.replace(/\/index$/, '')}`;
  if (!/^slug:/m.test(text.split('\n---\n')[0])) text = text.replace(/^---\n/, `---\nslug: ${yaml(slug)}\n`);
  const file = join(out, `${path}.md`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

// ---------- guides ----------
function guideFiles(platformDir) {
  const list = [];
  for (const [src, outDir] of GUIDES) {
    const abs = join(platformDir, 'docs', src);
    const files = src.endsWith('.md') ? [abs] : readdirSync(abs).filter((f) => f.endsWith('.md')).map((f) => join(abs, f));
    for (const f of files) {
      const name = f.split(/[\\/]/).pop();
      const srcRel = relative(join(platformDir, 'docs'), f).replace(/\\/g, '/');
      const base = /^(00-)?readme\.md$/i.test(name) ? 'index' : name.replace(/\.md$/, '');
      list.push({ abs: f, srcRel, outRel: `${outDir}/${base}.md`, url: `${outDir}/${base === 'index' ? '' : stripNum(base)}`.replace(/\/$/, '') });
    }
  }
  return list;
}

/** Relative links to other included guides stay relative (Docusaurus resolves .md links); the rest go to GitHub. */
export function rewriteLinks(md, srcRel, outRel, byRel, ref) {
  return md.replace(/\]\(([^)\s]+)\)/g, (all, target) => {
    if (/^(https?:|mailto:|#)/.test(target)) return all;
    const [path, anchor] = target.split('#');
    const resolved = posix.normalize(posix.join(posix.dirname(srcRel), decodeURI(path)));
    const hit = byRel.get(resolved);
    if (hit) return `](${posix.relative(posix.dirname(outRel), hit.outRel)}${anchor ? `#${anchor}` : ''})`;
    if (resolved.startsWith('..')) return `](${PLATFORM_REPO}/blob/${ref}/${resolved.replace(/^(\.\.\/)+/, '')}${anchor ? `#${anchor}` : ''})`;
    return `](${PLATFORM_REPO}/blob/${ref}/docs/${resolved}${anchor ? `#${anchor}` : ''})`;
  });
}

function writeGuides(platformDir, out, ref) {
  const files = guideFiles(platformDir);
  const byRel = new Map(files.map((f) => [f.srcRel, f]));
  const headings = [];
  for (const f of files) {
    let md = readFileSync(f.abs, 'utf8').replace(/\r\n/g, '\n');
    md = rewriteLinks(md, f.srcRel, f.outRel, byRel, ref);
    const title = (md.match(/^# (.+)$/m) ?? [])[1]?.trim() ?? stripNum(f.outRel.split('/').pop().replace(/\.md$/, ''));
    md = md.replace(/^# .+\n+/m, '');
    for (const m of md.matchAll(/^#{2,3} (.+)$/gm)) headings.push({ text: m[1].replace(/[`*]/g, '').trim(), outRel: f.outRel, id: headingId(m[1]), page: title });
    const file = join(out, f.outRel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, front({ title, custom_edit_url: null }) + md);
  }
  return { files, headings };
}

// ---------- pages for the product's Help keys ----------
function readMore(title, headings) {
  const t = title.toLowerCase().replace(/ dialog$/, '').replace(/^document automation: /, '');
  if (t.length < 4) return [];
  const re = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  const seen = new Set();
  return headings.filter((h) => re.test(h.text) && !seen.has(h.outRel + h.id) && seen.add(h.outRel + h.id)).slice(0, 6);
}

const KIND_INFO = {
  page: { label: 'Page', where: (v) => (v.where ? `In the menu: **${mdText(v.where)}**.` : '') },
  dialog: { label: 'Dialog', where: () => 'Opens from the page where you start this action; its **Docs** link brings you here.' },
  setting: { label: 'Settings section', where: (v) => `In **Manage > Platform > Settings > ${mdText(v.title)}**.` },
  item: { label: 'Item you can create', where: (v) => `In Studio or **Build > Agents**: **Create > ${mdText(v.title)}**.` },
  studio: { label: 'Studio', where: () => 'In **Build > Agents**, and in OneAgentStudio.' },
  docs: { label: 'Document Automation', where: () => 'In **Build > Document Automation**.' },
};

function writeUiPages(keys, headings, out, version) {
  const groups = {};
  for (const [key, v] of [...keys].sort((a, b) => a[1].title.localeCompare(b[1].title))) {
    const kind = key.split(':')[0];
    const path = helpPath(key);
    const info = KIND_INFO[kind];
    const more = readMore(v.title, headings);
    let md = front({ title: v.title, description: v.intro, custom_edit_url: null, displayed_sidebar: 'product' });
    if (v.intro) md += `${mdText(v.intro)}\n\n`;
    const where = info.where(v);
    if (where) md += `${where}\n\n`;
    if (more.length) {
      md += '## Read more\n\n';
      for (const h of more) md += `- [${mdText(h.text)}](${posix.relative(posix.dirname(path), h.outRel)}#${h.id}) (${mdText(h.page)})\n`;
      md += '\n';
    } else md += `This page is being written. Meanwhile, see the [user guide](${posix.relative(posix.dirname(path), 'user-guide/index.md')}).\n\n`;
    md += `<small>Help key \`${key}\`</small>\n`.replace(/<\/?small>/g, '');
    write(out, path, md);
    (groups[kind] ??= []).push({ path, title: v.title, where: v.where });
  }
  return groups;
}

// ---------- commands ----------
function writeCommands(commands, out) {
  const toolkits = new Map();
  for (const c of commands) {
    const path = helpPath(commandKey(c.id));
    const tkPath = path.split('/').slice(0, -1).join('/');
    if (!toolkits.has(tkPath)) toolkits.set(tkPath, { name: c.toolkit, id: c.toolkit_id, path: tkPath, items: [] });
    toolkits.get(tkPath).items.push({ ...c, path });
    const kindLabel = c.kind === 'condition' ? 'Condition' : c.kind === 'loop_type' ? 'Loop type' : 'Command';
    let md = front({ title: c.name, description: c.description, custom_edit_url: null, displayed_sidebar: 'commands' });
    md += `${mdText(c.description)}\n\n**${kindLabel}** in the [${mdText(c.toolkit)}](index.md) toolkit · id \`${c.id}\`\n\n`;
    if (c.inputs?.length) {
      md += '## Inputs\n\n| Input | Type | Required | Default | What it is |\n|---|---|---|---|---|\n';
      for (const i of c.inputs) md += `| ${cell(i.label || i.name)} | ${cell(i.type)} | ${i.required ? 'Yes' : 'No'} | ${i.default !== undefined && i.default !== '' ? `\`${String(i.default).replace(/[`|]/g, '')}\`` : ''} | ${cell(i.description)} |\n`;
      md += '\n';
    }
    if (c.outputs?.length) {
      md += '## Outputs\n\n| Output | Type | What it is |\n|---|---|---|\n';
      for (const o of c.outputs) md += `| ${cell(o.label || o.name)} | ${cell(o.type)} | ${cell(o.description)} |\n`;
      md += '\n';
    }
    write(out, path, md);
  }
  const list = [...toolkits.values()].sort((a, b) => a.name.localeCompare(b.name));
  for (const tk of list) {
    let md = front({ title: tk.name, custom_edit_url: null, displayed_sidebar: 'commands' });
    md += `${tk.items.length} commands. Toolkit id \`${tk.id}\`.\n\n| Command | What it does |\n|---|---|\n`;
    for (const c of tk.items.sort((a, b) => a.name.localeCompare(b.name))) md += `| [${cell(c.name)}](${c.path.split('/').pop()}.md) | ${cell(c.description)} |\n`;
    write(out, `${tk.path}/index`, md);
  }
  let md = front({ title: 'Commands', custom_edit_url: null, displayed_sidebar: 'commands' });
  md += `Every command agents can use: ${commands.length} in ${list.length} toolkits.\n\n| Toolkit | Commands |\n|---|---|\n`;
  for (const tk of list) md += `| [${cell(tk.name)}](${tk.path.replace(/^commands\//, '')}/index.md) | ${tk.items.length} |\n`;
  write(out, 'commands/index', md);
  return list;
}

// ---------- errors ----------
function writeErrors(errors, out) {
  const areas = new Map();
  for (const e of errors) {
    const path = helpPath(`error:${e.code}`);
    (areas.get(e.area) ?? areas.set(e.area, []).get(e.area)).push({ ...e, path });
    let md = front({ title: e.code, description: e.means[0] ?? undefined, custom_edit_url: null, displayed_sidebar: 'errors' });
    md += `Error code \`${e.code}\`, raised by ${mdText(e.where || 'the platform')}. Area: [${e.area}](areas/${e.area.toLowerCase()}.md).\n\n`;
    md += '## What it means\n\n' + (e.means.length ? e.means.map((x) => `- ${mdText(x)}`).join('\n') : '- See the message shown with the code.') + '\n\n';
    md += '## What to do\n\n' + (e.todo.length ? e.todo.map((x) => `- ${mdText(x)}`).join('\n') : '- Read the message shown with the code; if it keeps happening, contact support with the run id.') + '\n\n';
    md += 'In a Try block, a Catch can match this code. An internal error shows a reference such as `ERR-…`: an administrator finds the details beside it in the server log.\n';
    // search keeps "RUN.INPUT_MISSING" as one word: the parts make "INPUT_MISSING" and "input missing" find it too
    const [areaPart, ...rest] = e.code.split('.');
    md += `\nSearch words: ${areaPart} ${rest.join('.')} ${rest.join(' ').replace(/[_.]/g, ' ').toLowerCase()}\n`;
    write(out, path, md);
  }
  const list = [...areas.keys()].sort();
  for (const a of list) {
    let md = front({ title: `${a} errors`, custom_edit_url: null, displayed_sidebar: 'errors' });
    md += '| Code | What it means |\n|---|---|\n';
    for (const e of areas.get(a)) md += `| [${e.code}](../${e.path.split('/').pop()}.md) | ${cell(e.means[0] ?? '')} |\n`;
    write(out, `errors/areas/${a.toLowerCase()}`, md);
  }
  let md = front({ title: 'Error codes', custom_edit_url: null, displayed_sidebar: 'errors' });
  md += `Every error code the platform raises: ${errors.length} in ${list.length} areas. A step's error shows its code (for example \`EXCEL.IO_ERROR\`), which a Try block's Catch can match.\n\n`;
  md += list.map((a) => `[${a}](areas/${a.toLowerCase()}.md) (${areas.get(a).length})`).join(' · ') + '\n';
  write(out, 'errors/index', md);
  return list;
}

// ---------- home and sidebars ----------
function writeHome(out, version, counts) {
  let md = front({ title: 'ONEOFFICEAUTOMATION documentation', slug: '/', custom_edit_url: null, displayed_sidebar: 'guides' });
  md += `Documentation for ONEOFFICEAUTOMATION ${version}: One CommandCenter, OneAgentStudio and OneRunner.\n\n`;
  md += '| Start here | |\n|---|---|\n';
  md += '| [Getting started](user-guide/01-getting-started.md) | Install, sign in and run a first agent |\n';
  md += '| [Install and operate](infrastructure/index.md) | System requirements, Windows, Linux and containers, networks, databases, backups, upgrades |\n';
  md += `| [Product pages](pages/index.md) | What each page, dialog and setting does (${counts.ui}) |\n`;
  md += `| [Commands](commands/index.md) | Every command agents can use (${counts.commands}) |\n`;
  md += `| [Error codes](errors/index.md) | What each error means and what to do (${counts.errors}) |\n`;
  md += '| [Command line](reference/cli.md) | The `ooa` command |\n\n';
  md += 'Installation files are on [downloads.oneofficeautomation.com](https://downloads.oneofficeautomation.com/). Partners raise tickets on [support.oneofficeautomation.com](https://support.oneofficeautomation.com/).\n';
  write(out, 'index', md);
}

const KIND_TITLES = { page: 'Pages', dialog: 'Dialogs', setting: 'Settings sections', item: 'Items you can create', studio: 'Studio', docs: 'Document Automation' };

function writeProductIndex(out, groups) {
  let md = front({ title: 'Product pages', custom_edit_url: null, displayed_sidebar: 'product' });
  md += 'What each page, dialog and setting of the product does. Each one\'s **Docs** link in the product opens its page here.\n\n';
  for (const [kind, items] of Object.entries(groups)) {
    md += `## ${KIND_TITLES[kind] ?? kind}\n\n`;
    for (const i of items) md += `- [${mdText(i.title)}](../${i.path}.md)${i.where ? ` (${mdText(i.where)})` : ''}\n`;
    md += '\n';
  }
  write(out, 'pages/index', md);
}

function sidebars(guides, groups, toolkits, areas) {
  const doc = (id, label) => (label ? { type: 'doc', id, label } : { type: 'doc', id });
  const idOf = (outRel) => outRel.replace(/\.md$/, '').replace(/(^|\/)\d+-/g, '$1');
  const guideCats = GUIDES.map(([, dir, label]) => ({
    type: 'category', label, collapsed: dir !== 'user-guide',
    items: guides.files.filter((f) => f.outRel.startsWith(`${dir}/`)).sort((a, b) => a.outRel.localeCompare(b.outRel)).map((f) => doc(idOf(f.outRel))),
  }));
  const byKind = Object.entries(groups).map(([kind, items]) => ({
    type: 'category', label: KIND_TITLES[kind] ?? kind, collapsed: kind !== 'page', items: items.map((i) => doc(i.path)),
  }));
  return {
    guides: [doc('index', 'Home'), ...guideCats],
    product: [doc('pages/index', 'All product pages'), ...byKind],
    commands: [doc('commands/index', 'All toolkits'), ...toolkits.map((t) => doc(`${t.path}/index`, t.name))],
    errors: [doc('errors/index', 'All areas'), ...areas.map((a) => doc(`errors/areas/${a.toLowerCase()}`, a))],
  };
}

// ---------- main ----------
export function generate({ platformDir, out = join(APP, 'docs'), ref = 'master', contentDir = join(APP, 'content'), metaDir = APP }) {
  const gradle = readFileSync(join(platformDir, 'platform', 'build.gradle.kts'), 'utf8');
  const version = (gradle.match(/version = "([^"]+)"/) ?? [])[1];
  if (!version) throw new Error('No version in platform/build.gradle.kts');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const guides = writeGuides(platformDir, out, ref);
  const uiKeys = collectUiKeys(platformDir);
  const groups = writeUiPages(uiKeys, guides.headings, out, version);
  writeProductIndex(out, groups);
  const commands = readCommands(platformDir);
  const toolkits = writeCommands(commands, out);
  const errors = readErrors(platformDir);
  const areas = writeErrors(errors, out);
  writeHome(out, version, { ui: uiKeys.size, commands: commands.length, errors: errors.length });
  if (existsSync(contentDir)) cpSync(contentDir, out, { recursive: true });

  const helpKeys = [...uiKeys.keys(), ...commands.map((c) => commandKey(c.id)), ...errors.map((e) => `error:${e.code}`)];
  const paths = new Map();
  for (const k of helpKeys) {
    const p = helpPath(k);
    if (paths.has(p) && paths.get(p) !== k) throw new Error(`Two help keys share the address ${p}: ${paths.get(p)} and ${k}`);
    paths.set(p, k);
  }
  writeFileSync(join(metaDir, 'sidebars.generated.json'), `${JSON.stringify(sidebars(guides, groups, toolkits, areas), null, 1)}\n`);
  writeFileSync(join(metaDir, 'help-keys.json'), `${JSON.stringify({ version, ref, keys: Object.fromEntries([...paths].map(([p, k]) => [k, p])) }, null, 1)}\n`);
  return { version, guides: guides.files.length, ui: uiKeys.size, commands: commands.length, errors: errors.length, keys: paths.size };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : undefined; };
  const platformDir = opt('platform') ?? process.env.OOA_PLATFORM_DIR;
  if (!platformDir) { console.error('Usage: node scripts/generate.mjs --platform <Platform checkout> [--ref <tag>] [--out docs]'); process.exit(2); }
  const r = generate({ platformDir: resolve(platformDir), ref: opt('ref') ?? 'master', out: opt('out') ? resolve(opt('out')) : undefined });
  console.log(`Docs ${r.version}: ${r.guides} guides, ${r.ui} product pages, ${r.commands} commands, ${r.errors} error codes (${r.keys} help addresses).`);
}
