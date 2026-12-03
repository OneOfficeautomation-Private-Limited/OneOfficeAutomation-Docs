// Generates the docs site's content for one product version from a checkout of OneOfficeAutomation-Platform.
//   node scripts/generate.mjs --platform <Platform checkout> [--ref <git tag or branch for links>] [--out docs]
// Writes: the guides (user guide, installation and operations, command line), one page for every Help key the product
// shows (pages, dialogs, Settings sections, Create items, Studio and Document Automation tabs), one page per command
// and per error code, the sidebars (sidebars.generated.json) and help-keys.json (every key and its address) that
// scripts/check-help.mjs checks after the build. Hand-written pages in content/<same path>.md replace generated ones.
// Product screenshots found in static/img/shots/ go into the pages (scripts/lib/shots.mjs, shots.json); the home page is
// index.mdx, drawn by src/components/DocsHome.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectUiKeys, commandKey, helpPath } from './lib/helpkeys.mjs';
import { readCommands, readErrors } from './lib/catalog.mjs';
import { findShot, headingWords, insertAfterHeading, readShotMap, shotHtml, shotNameForKey } from './lib/shots.mjs';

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
/** Front matter for "Last updated": { date } of the newest Platform commit that touched one of `paths`. */
const lastUpdate = (dates, ...paths) => { const date = dates(paths); return date ? { date } : undefined; };
/** What the product pages are made from (titles, menu places, intros, Read more links). */
/** A page's address (no version) from its file: "user-guide/01-getting-started.md" -> "user-guide/getting-started". */
export const urlOfOut = (outRel) => outRel.replace(/\.mdx?$/, '').split('/').map(stripNum).join('/').replace(/(^|\/)(index|readme)$/i, '');
const UI_SOURCES = ['platform/ui/src/shell/menu.ts', 'platform/ui/src/shell/PageIntro.tsx', 'platform/ui/src/console/Settings.tsx', 'platform/ui/src/studio/itemTypes.ts', 'docs/user-guide'];

/**
 * The commit dates of the Platform checkout's files, or a function that always says "unknown" when the checkout has no
 * history (not a git checkout, or a shallow one, where every file would get the date of the one commit there is).
 */
export function gitDates(platformDir) {
  const unknown = Object.assign(() => undefined, { known: false });
  const git = (...args) => execFileSync('git', ['-C', platformDir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try { if (git('rev-parse', '--is-shallow-repository') !== 'false') return unknown; } catch { return unknown; }
  const memo = new Map();
  const dates = (paths) => {
    const k = paths.join('\0');
    if (!memo.has(k)) {
      let d;
      try { d = git('log', '-1', '--format=%cs', '--', ...paths) || undefined; } catch { d = undefined; }
      memo.set(k, d);
    }
    return memo.get(k);
  };
  return Object.assign(dates, { known: true });
}

function front(fields) {
  // Docusaurus 3.10 copies front matter into JavaScript without escaping a backslash ("DOMAIN\user" breaks the build):
  // a description with one is left out (the page text still has it), and a title shows ∖ instead.
  if (typeof fields.description === 'string' && fields.description.includes('\\')) delete fields.description;
  if (typeof fields.title === 'string') fields.title = fields.title.replace(/\\/g, '∖');
  const lines = Object.entries(fields).filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? yaml(v) : typeof v === 'object' ? JSON.stringify(v) : v}`);
  return `---\n${lines.join('\n')}\n---\n\n`;
}

function write(out, path, text, ext = 'md') {
  // an explicit address for every generated page: a file named like its folder would otherwise become the folder's page
  const slug = path === 'index' ? '/' : `/${path.replace(/\/index$/, '')}`;
  if (!/^slug:/m.test(text.split('\n---\n')[0])) text = text.replace(/^---\n/, `---\nslug: ${yaml(slug)}\n`);
  const file = join(out, `${path}.${ext}`);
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

function writeGuides(platformDir, out, ref, ctx) {
  const files = guideFiles(platformDir);
  const byRel = new Map(files.map((f) => [f.srcRel, f]));
  const headings = [];
  for (const f of files) {
    let md = readFileSync(f.abs, 'utf8').replace(/\r\n/g, '\n');
    md = rewriteLinks(md, f.srcRel, f.outRel, byRel, ref);
    const title = (md.match(/^# (.+)$/m) ?? [])[1]?.trim() ?? stripNum(f.outRel.split('/').pop().replace(/\.md$/, ''));
    md = md.replace(/^# .+\n+/m, '');
    for (const m of md.matchAll(/^#{2,3} (.+)$/gm)) headings.push({ text: m[1].replace(/[`*]/g, '').trim(), outRel: f.outRel, id: headingId(m[1]), page: title });
    md = placeChapterShots(md, f, title, ctx);
    const file = join(out, f.outRel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, front({ title, custom_edit_url: null, last_update: lastUpdate(ctx.dates, `docs/${f.srcRel}`) }) + md);
  }
  return { files, headings };
}

/** The named views shots.json places in this chapter, each after its heading; missing pictures and headings are skipped. */
function placeChapterShots(md, f, title, ctx) {
  for (const p of ctx.shotMap.chapters.filter((c) => c.file === f.srcRel)) {
    const shot = findShot(ctx.shotsDir, p.shot);
    const next = insertAfterHeading(md, p.after, shot ? shotHtml(shot, { alt: p.alt ?? title, caption: p.caption }) : '');
    // a heading that has gone is reported even while the picture is missing, so shots.json is kept up to date
    if (next === null) { ctx.warnings.push(`shots.json: no heading "${p.after}" in ${f.srcRel}`); continue; }
    if (!shot) continue;
    md = next;
    ctx.placed.push(`${f.srcRel}: ${p.shot}`);
  }
  return md;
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

const CAPTIONS = {
  page: (t) => `The ${t} page in One CommandCenter.`,
  studio: (t) => `${t} in OneAgentStudio.`,
  docs: (t) => `${t} in One CommandCenter.`,
  setting: (t) => `The ${t} section of Settings.`,
};

function writeUiPages(keys, headings, out, version, ctx) {
  const groups = {};
  for (const [key, v] of [...keys].sort((a, b) => a[1].title.localeCompare(b[1].title))) {
    const kind = key.split(':')[0];
    const path = helpPath(key);
    const info = KIND_INFO[kind];
    const more = readMore(v.title, headings);
    let md = front({ title: v.title, description: v.intro, custom_edit_url: null, displayed_sidebar: 'product', last_update: lastUpdate(ctx.dates, ...UI_SOURCES) });
    // the page's own picture (page-activity.png), else the view shots.json names for it; right after the intro
    const shot = findShot(ctx.shotsDir, shotNameForKey(key)) ?? findShot(ctx.shotsDir, ctx.shotMap.pages[key]);
    const figure = shot ? `${shotHtml(shot, { alt: v.title, caption: (CAPTIONS[kind] ?? ((t) => `${t}.`))(v.title) })}\n\n` : '';
    if (shot) ctx.placed.push(`${path}: ${shot.name}`);
    if (v.intro) md += `${mdText(v.intro)}\n\n${figure}`;
    const where = info.where(v);
    if (where) md += `${where}\n\n`;
    if (!v.intro) md += figure;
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
function writeCommands(commands, out, ctx) {
  const updated = lastUpdate(ctx.dates, 'docs/reference/action-catalog.jsonl');
  const toolkits = new Map();
  for (const c of commands) {
    const path = helpPath(commandKey(c.id));
    const tkPath = path.split('/').slice(0, -1).join('/');
    if (!toolkits.has(tkPath)) toolkits.set(tkPath, { name: c.toolkit, id: c.toolkit_id, path: tkPath, items: [] });
    toolkits.get(tkPath).items.push({ ...c, path });
    const kindLabel = c.kind === 'condition' ? 'Condition' : c.kind === 'loop_type' ? 'Loop type' : 'Command';
    let md = front({ title: c.name, description: c.description, custom_edit_url: null, displayed_sidebar: 'commands', last_update: updated });
    const ins = c.inputs?.length ?? 0;
    const req = (c.inputs ?? []).filter((i) => i.required).length;
    const outs = c.outputs?.length ?? 0;
    const counts = `${ins ? `${ins} input${ins === 1 ? '' : 's'}${req ? ` (${req} required)` : ''}` : 'no inputs'}, ${outs ? `${outs} output${outs === 1 ? '' : 's'}` : 'no outputs'}`;
    md += `${mdText(c.description)}\n\n<div class="doc-summary">\n\n**${kindLabel}** in the [${mdText(c.toolkit)}](index.md) toolkit · id \`${c.id}\` · ${counts}\n\n</div>\n\n`;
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
    let md = front({ title: tk.name, custom_edit_url: null, displayed_sidebar: 'commands', last_update: updated });
    md += `${tk.items.length} commands. Toolkit id \`${tk.id}\`.\n\n| Command | What it does |\n|---|---|\n`;
    for (const c of tk.items.sort((a, b) => a.name.localeCompare(b.name))) md += `| [${cell(c.name)}](${c.path.split('/').pop()}.md) | ${cell(c.description)} |\n`;
    write(out, `${tk.path}/index`, md);
  }
  let md = front({ title: 'Commands', custom_edit_url: null, displayed_sidebar: 'commands', last_update: updated });
  md += `Every command agents can use: ${commands.length} in ${list.length} toolkits.\n\n| Toolkit | Commands |\n|---|---|\n`;
  for (const tk of list) md += `| [${cell(tk.name)}](${tk.path.replace(/^commands\//, '')}/index.md) | ${tk.items.length} |\n`;
  write(out, 'commands/index', md);
  return list;
}

// ---------- errors ----------
function writeErrors(errors, out, ctx) {
  const updated = lastUpdate(ctx.dates, 'docs/reference/error-codes.md');
  const areas = new Map();
  for (const e of errors) {
    const path = helpPath(`error:${e.code}`);
    (areas.get(e.area) ?? areas.set(e.area, []).get(e.area)).push({ ...e, path });
    let md = front({ title: e.code, description: e.means[0] ?? undefined, custom_edit_url: null, displayed_sidebar: 'errors', last_update: updated });
    md += `<div class="doc-summary">\n\nError code \`${e.code}\`, raised by ${mdText(e.where || 'the platform')}. Area: [${e.area}](areas/${e.area.toLowerCase()}.md).\n\n</div>\n\n`;
    md += '## What it means\n\n' + (e.means.length ? e.means.map((x) => `- ${mdText(x)}`).join('\n') : '- See the message shown with the code.') + '\n\n';
    md += '## What to do\n\n' + (e.todo.length ? e.todo.map((x) => `- ${mdText(x)}`).join('\n') : '- Read the message shown with the code; if it keeps happening, contact support with the run id.') + '\n\n';
    md += 'In a Try block, a Catch can match this code. An internal error shows a reference such as `ERR-…`: an administrator finds the details beside it in the server log.\n';
    // search keeps "RUN.INPUT_MISSING" as one word: the parts make "INPUT_MISSING" and "input missing" find it too
    const [areaPart, ...rest] = e.code.split('.');
    md += `\n<p class="search-words">Search words: ${areaPart} ${rest.join('.')} ${rest.join(' ').replace(/[_.]/g, ' ').toLowerCase()}</p>\n`;
    write(out, path, md);
  }
  const list = [...areas.keys()].sort();
  for (const a of list) {
    let md = front({ title: `${a} errors`, custom_edit_url: null, displayed_sidebar: 'errors', last_update: updated });
    md += '| Code | What it means |\n|---|---|\n';
    for (const e of areas.get(a)) md += `| [${e.code}](../${e.path.split('/').pop()}.md) | ${cell(e.means[0] ?? '')} |\n`;
    write(out, `errors/areas/${a.toLowerCase()}`, md);
  }
  let md = front({ title: 'Error codes', custom_edit_url: null, displayed_sidebar: 'errors', last_update: updated });
  md += `Every error code the platform raises: ${errors.length} in ${list.length} areas. A step's error shows its code (for example \`EXCEL.IO_ERROR\`), which a Try block's Catch can match.\n\n`;
  md += list.map((a) => `[${a}](areas/${a.toLowerCase()}.md) (${areas.get(a).length})`).join(' · ') + '\n';
  write(out, 'errors/index', md);
  return list;
}

// ---------- home and sidebars ----------
/** The home page's tiles: [address without version, title, line, icon]. Only pages that exist get a tile. */
export const HOME_TILES = [
  ['user-guide/getting-started', 'Get started', 'Install, sign in and run your first agent.', 'rocket'],
  ['user-guide/studio-basics', 'Build agents in Studio', 'Make agents from steps, variables and checks in OneAgentStudio.', 'studio'],
  ['user-guide/operators-guide', 'Run and schedule', 'Run agents on runners, schedule and trigger them, follow every run.', 'clock'],
  ['user-guide/administrators-guide', 'Administration', 'People, roles, sign-in, credentials, settings and licences.', 'shield'],
  ['pages/docautomation', 'Document automation', 'Read invoices and other documents, check them and pass the data on.', 'document'],
  ['commands', 'Commands reference', 'Every command agents can use, with its inputs and outputs ({commands}).', 'blocks'],
  ['errors', 'Error codes', 'What each error code means and what to do ({errors}).', 'alert'],
  ['release-notes', "What's new", 'Release notes: what changed in each version.', 'spark'],
  ['infrastructure', 'Install and operate', 'System requirements, Windows, Linux and containers, upgrades, backups.', 'server'],
];
/** Popular topics: [chapter address, heading words, label]. Only headings that exist are listed. */
export const POPULAR = [
  ['user-guide/studio-basics', 'create an agent', 'Create an agent'],
  ['user-guide/studio-building-agents', 'variables', 'Work with variables'],
  ['user-guide/studio-running-and-debugging', 'debug with breakpoints', 'Debug with breakpoints'],
  ['user-guide/operators-guide', 'schedules', 'Schedule agents'],
  ['user-guide/operators-guide', 'triggers', 'Start agents with triggers'],
  ['user-guide/operators-guide', 'work queues', 'Work queues'],
  ['user-guide/runner-guide', 'register a runner', 'Register a runner'],
  ['user-guide/administrators-guide', 'users', 'Add and change users'],
  ['user-guide/administrators-guide', 'credential vault', 'Credential vault'],
  ['user-guide/publishing-to-command-center', 'check in an agent', 'Check in an agent'],
  ['user-guide/web-and-desktop-automation', 'capture a web element', 'Capture a web element'],
  ['user-guide/working-with-office-files-email-and-documents', 'send an email', 'Send an email'],
];
/** Reading paths by role (shown beside the hero when there is no screenshot yet). */
export const ROLES = [
  ['user-guide/studio-basics', 'Builder', 'You make agents'],
  ['user-guide/business-users', 'Business user', 'You use agents and tasks in your daily work'],
  ['user-guide/operators-guide', 'Operator', 'You run, schedule and watch agents'],
  ['user-guide/administrators-guide', 'Administrator', 'You set One CommandCenter up and keep it safe'],
  ['user-guide/runner-guide', 'Runner owner', 'You look after the computers that run agents'],
];

/** Addresses (no version) of every page in the output folder. */
function pageUrls(out) {
  const urls = new Set();
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name), `${rel}${e.name}/`);
      else if (/\.mdx?$/.test(e.name)) urls.add(urlOfOut(`${rel}${e.name}`));
    }
  };
  walk(out, '');
  return urls;
}

/** What the home page shows (src/components/DocsHome), from what was generated. */
export function homeData({ version, counts, urls, headings, shotsDir }) {
  const at = (u) => `/${version}/${u}`.replace(/\/$/, '/');
  const fill = (t) => t.replace(/\{(\w+)\}/g, (_, k) => String(counts[k] ?? ''));
  const tiles = HOME_TILES.filter(([u]) => urls.has(u)).map(([u, title, text, icon]) => ({ to: at(u), title, text: fill(text), icon }));
  const popular = [];
  for (const [u, words, label] of POPULAR) {
    const h = headings.find((x) => urlOfOut(x.outRel) === u && headingWords(x.text) === words);
    if (h) popular.push({ to: `${at(u)}#${h.id}`, label, page: h.page });
  }
  const roles = ROLES.filter(([u]) => urls.has(u)).map(([u, title, text]) => ({ to: at(u), title, text }));
  const shot = findShot(shotsDir, 'console-overview');
  return {
    version,
    lead: `Guides and reference for One CommandCenter, OneAgentStudio and OneRunner ${version}: how to build, run and manage agents, every command and every error code.`,
    stats: [`${counts.guides} guides`, `${counts.ui} product pages`, `${counts.commands} commands`, `${counts.errors} error codes`],
    hero: shot ? { src: shot.src, width: shot.width, height: shot.height, alt: 'One CommandCenter', caption: 'One CommandCenter, the web console.' } : null,
    tiles, popular, roles,
  };
}

function writeHome(out, data, updated) {
  // MDX, so the page can be drawn by a component; no sidebar, no table of contents, no title (the hero has it)
  const md = `${front({ title: 'ONEOFFICEAUTOMATION documentation', slug: '/', description: data.lead, custom_edit_url: null, hide_title: true, hide_table_of_contents: true, last_update: updated })
    .replace(/\n---\n\n$/, '\ndisplayed_sidebar: null\npagination_prev: null\npagination_next: null\n---\n\n')}`
    + `import DocsHome from '@site/src/components/DocsHome';\n\n<DocsHome data={${JSON.stringify(data)}} />\n`;
  write(out, 'index', md, 'mdx');
}

const KIND_TITLES = { page: 'Pages', dialog: 'Dialogs', setting: 'Settings sections', item: 'Items you can create', studio: 'Studio', docs: 'Document Automation' };

function writeProductIndex(out, groups, ctx) {
  let md = front({ title: 'Product pages', custom_edit_url: null, displayed_sidebar: 'product', last_update: lastUpdate(ctx.dates, ...UI_SOURCES) });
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
export function generate({ platformDir, out = join(APP, 'docs'), ref = 'master', contentDir = join(APP, 'content'), metaDir = APP,
  shotsDir = join(APP, 'static', 'img', 'shots'), shotMap = join(APP, 'shots.json') }) {
  const gradle = readFileSync(join(platformDir, 'platform', 'build.gradle.kts'), 'utf8');
  const version = (gradle.match(/version = "([^"]+)"/) ?? [])[1];
  if (!version) throw new Error('No version in platform/build.gradle.kts');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const ctx = { dates: gitDates(platformDir), shotsDir, shotMap: readShotMap(shotMap), placed: [], warnings: [] };
  const guides = writeGuides(platformDir, out, ref, ctx);
  const uiKeys = collectUiKeys(platformDir);
  const groups = writeUiPages(uiKeys, guides.headings, out, version, ctx);
  writeProductIndex(out, groups, ctx);
  const commands = readCommands(platformDir);
  const toolkits = writeCommands(commands, out, ctx);
  const errors = readErrors(platformDir);
  const areas = writeErrors(errors, out, ctx);
  if (existsSync(contentDir)) cpSync(contentDir, out, { recursive: true });
  // the home page last, so its tiles only point at pages that exist (a hand-written content/index.md replaces it)
  if (!existsSync(join(out, 'index.md'))) {
    const counts = { guides: guides.files.length, ui: uiKeys.size, commands: commands.length, errors: errors.length };
    writeHome(out, homeData({ version, counts, urls: pageUrls(out), headings: guides.headings, shotsDir }), lastUpdate(ctx.dates, 'docs'));
  }

  const helpKeys = [...uiKeys.keys(), ...commands.map((c) => commandKey(c.id)), ...errors.map((e) => `error:${e.code}`)];
  const paths = new Map();
  for (const k of helpKeys) {
    const p = helpPath(k);
    if (paths.has(p) && paths.get(p) !== k) throw new Error(`Two help keys share the address ${p}: ${paths.get(p)} and ${k}`);
    paths.set(p, k);
  }
  writeFileSync(join(metaDir, 'sidebars.generated.json'), `${JSON.stringify(sidebars(guides, groups, toolkits, areas), null, 1)}\n`);
  // lastUpdate: every page has its "Last updated" date in its front matter (docusaurus.config.mjs shows dates only then)
  writeFileSync(join(metaDir, 'help-keys.json'), `${JSON.stringify({ version, ref, lastUpdate: ctx.dates.known, keys: Object.fromEntries([...paths].map(([p, k]) => [k, p])) }, null, 1)}\n`);
  return { version, guides: guides.files.length, ui: uiKeys.size, commands: commands.length, errors: errors.length, keys: paths.size, shots: ctx.placed, warnings: ctx.warnings, lastUpdate: ctx.dates.known };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : undefined; };
  const platformDir = opt('platform') ?? process.env.OOA_PLATFORM_DIR;
  if (!platformDir) { console.error('Usage: node scripts/generate.mjs --platform <Platform checkout> [--ref <tag>] [--out docs]'); process.exit(2); }
  const r = generate({ platformDir: resolve(platformDir), ref: opt('ref') ?? 'master', out: opt('out') ? resolve(opt('out')) : undefined });
  console.log(`Docs ${r.version}: ${r.guides} guides, ${r.ui} product pages, ${r.commands} commands, ${r.errors} error codes (${r.keys} help addresses).`);
  console.log(`Screenshots placed: ${r.shots.length}. Last updated dates: ${r.lastUpdate ? 'yes' : 'no (the Platform checkout has no history)'}.`);
  for (const w of r.warnings) console.warn(`Warning: ${w}`);
}
