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
import { assignNumbers, readNumbers, writeNumbers } from './lib/numbers.mjs';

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
/** The headings (data/groups.json) the Commands and Error codes lists put toolkits and areas under; 'Other' when unnamed. */
export function groupNamer(file = join(APP, 'data', 'groups.json')) {
  const { groups } = JSON.parse(readFileSync(file, 'utf8'));
  const by = new Map();
  for (const g of groups) for (const n of g.names) by.set(n, g.label);
  const order = [...groups.map((g) => g.label), 'Other'];
  const of = (name) => by.get(String(name).toLowerCase().replace(/^ooa\./, '')) ?? 'Other';
  return Object.assign(of, { order });
}
/** The list pages (errors, commands, product pages): an MDX page drawn by src/components/ListPage from _list.json beside it. */
function writeListPage(out, dir, fields, data) {
  const md = front({ ...fields, custom_edit_url: null, hide_title: true, hide_table_of_contents: true })
    .replace(/\n---\n\n$/, '\ndisplayed_sidebar: null\npagination_prev: null\npagination_next: null\n---\n\n')
    + "import ListPage from '@site/src/components/ListPage';\nimport data from './_list.json';\n\n<ListPage data={data} />\n";
  write(out, `${dir}/index`, md, 'mdx');
  writeFileSync(join(out, dir, '_list.json'), JSON.stringify(data));
}
const sortedGroups = (order, map) => order.filter((g) => map.has(g)).map((g) => [g, map.get(g)]);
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
    (groups[kind] ??= []).push({ path, title: v.title, where: v.where, intro: v.intro });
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
  // the list (look A): every command, numbered, grouped by toolkit under headings
  const at = (p) => `/${ctx.version}/${p}`;
  const KINDS = { action: 'Command', condition: 'Condition', loop_type: 'Loop type' };
  const byGroup = new Map();
  for (const tk of list) (byGroup.get(ctx.groupOf(tk.id)) ?? byGroup.set(ctx.groupOf(tk.id), []).get(ctx.groupOf(tk.id))).push(tk);
  const rows = list.flatMap((tk) => tk.items.map((c) => ({ name: c.name, toolkit: tk.name, tk: tk.id, group: ctx.groupOf(tk.id), kind: KINDS[c.kind] ?? 'Command',
    id: c.id, description: c.description ?? '', to: at(c.path) })));
  writeListPage(out, 'commands', { title: 'Commands', description: `Every command agents can use: ${commands.length} in ${list.length} toolkits.`, last_update: updated }, {
    base: at('commands'),
    eyebrow: 'Reference',
    title: 'Commands',
    intro: 'Every command agents can use, with what it does. Open a command for its inputs and outputs.',
    badges: [`${commands.length.toLocaleString("en")} commands`, `${list.length} toolkits`],
    search: { placeholder: 'Find a command, toolkit or id' },
    searchIn: ['name', 'toolkit', 'id', 'description'],
    filters: [
      { name: 'group', label: 'Group', options: sortedGroups(ctx.groupOf.order, byGroup).map(([g]) => ({ value: g, label: g })) },
      { name: 'toolkit', key: 'tk', label: 'Toolkit', options: list.map((tk) => ({ value: tk.id, label: tk.name })) },
      { name: 'type', key: 'kind', label: 'Type', options: [...new Set(rows.map((r) => r.kind))].sort().map((k) => ({ value: k, label: k })) },
    ],
    sort: { name: 'sort', label: 'Sort', options: [
      { value: 'toolkit', label: 'Toolkit', keys: ['toolkit', 'name'] }, { value: 'name', label: 'Name A–Z', keys: ['name', 'toolkit'] }] },
    groupsLabel: 'Toolkits',
    groups: sortedGroups(ctx.groupOf.order, byGroup).map(([g, tks]) => ({ label: g, filter: 'group', value: g, count: tks.reduce((n, tk) => n + tk.items.length, 0),
      items: tks.map((tk) => ({ label: tk.name, filter: 'toolkit', value: tk.id, count: tk.items.length })) })),
    columns: [
      { key: 'name', label: 'Command', width: 26, link: 'to' },
      { key: 'toolkit', label: 'Toolkit', width: 18 },
      { key: 'kind', label: 'Type', width: 10 },
      { key: 'description', label: 'What it does', cls: 'wrap' },
    ],
    rows,
  });
  return list;
}

// ---------- errors ----------
/** One error page: the fixed reference, what it means, what to do; previous and next within its area (by reference). */
function writeErrors(errors, out, ctx) {
  const updated = lastUpdate(ctx.dates, 'docs/reference/error-codes.md');
  const at = (p) => `/${ctx.version}/${p}`;
  const areas = new Map();
  for (const e of errors) (areas.get(e.area) ?? areas.set(e.area, []).get(e.area)).push({ ...e, path: helpPath(`error:${e.code}`), ref: ctx.refOf(e.code) });
  for (const list of areas.values()) list.sort((a, b) => a.ref.localeCompare(b.ref));
  for (const [area, list] of areas) {
    list.forEach((e, i) => {
      const prev = list[i - 1];
      const next = list[i + 1];
      let md = front({ title: e.code, description: e.means[0] ?? undefined, custom_edit_url: null, displayed_sidebar: 'errors', last_update: updated,
        pagination_prev: prev ? prev.path : null, pagination_next: next ? next.path : null });
      md += `<div class="ok-page-kit ok-detail ok-in-doc">\n<dl class="ok-fields">\n<div><dt>Reference</dt><dd class="ok-mono">${e.ref}</dd></div>\n`
        + `<div><dt>Code</dt><dd class="ok-mono">${e.code}</dd></div>\n<div><dt>Area</dt><dd>${area} (${mdText(ctx.groupOf(area))})</dd></div>\n`
        + `<div><dt>Raised by</dt><dd>${mdText(e.where || 'the platform')}</dd></div>\n</dl>\n</div>\n\n`;
      md += '## What it means\n\n' + (e.means.length ? e.means.map((x) => `- ${mdText(x)}`).join('\n') : '- See the message shown with the code.') + '\n\n';
      md += '## What to do\n\n' + (e.todo.length ? e.todo.map((x) => `- ${mdText(x)}`).join('\n') : '- Read the message shown with the code; if it keeps happening, contact support with the run id.') + '\n\n';
      md += 'In a Try block, a Catch can match this code. An internal error shows a reference such as `ERR-…`: an administrator finds the details beside it in the server log.\n\n';
      md += `More: every code of the [${area} area](areas/${area.toLowerCase()}.md), or [all error codes](index.mdx).\n`;
      // search keeps "RUN.INPUT_MISSING" as one word: the parts make "INPUT_MISSING" and "input missing" find it too
      const [areaPart, ...rest] = e.code.split('.');
      md += `\n<p class="search-words">Search words: ${e.ref} ${areaPart} ${rest.join('.')} ${rest.join(' ').replace(/[_.]/g, ' ').toLowerCase()}</p>\n`;
      write(out, e.path, md);
    });
  }
  const names = [...areas.keys()].sort();
  for (const a of names) {
    let md = front({ title: `${a} errors`, custom_edit_url: null, displayed_sidebar: 'errors', last_update: updated });
    md += '| Reference | Code | What it means |\n|---|---|---|\n';
    for (const e of areas.get(a)) md += `| ${e.ref} | [${e.code}](../${e.path.split('/').pop()}.md) | ${cell(e.means[0] ?? '')} |\n`;
    write(out, `errors/areas/${a.toLowerCase()}`, md);
  }

  // the list (look A): every code, numbered, grouped by area under headings
  const rows = [...areas.values()].flat().sort((a, b) => a.ref.localeCompare(b.ref))
    .map((e) => ({ ref: e.ref, code: e.code, area: e.area, group: ctx.groupOf(e.area), means: e.means[0] ?? '', to: at(e.path) }));
  const byGroup = new Map();
  for (const a of names) (byGroup.get(ctx.groupOf(a)) ?? byGroup.set(ctx.groupOf(a), []).get(ctx.groupOf(a))).push(a);
  writeListPage(out, 'errors', { title: 'Error codes', description: `Every error code the platform raises: ${errors.length} in ${names.length} areas.`, last_update: updated }, {
    base: at('errors'),
    eyebrow: 'Reference',
    title: 'Error codes',
    intro: "Every error code the platform raises. A step's error shows its code (for example EXCEL.IO_ERROR), which a Try block's Catch can match. The reference (E-0121-001) never changes.",
    badges: [`${errors.length.toLocaleString("en")} codes`, `${names.length} areas`],
    search: { placeholder: 'Find a code, reference or message' },
    searchIn: ['ref', 'code', 'area', 'means'],
    filters: [
      { name: 'group', label: 'Group', options: sortedGroups(ctx.groupOf.order, byGroup).map(([g]) => ({ value: g, label: g })) },
      { name: 'area', label: 'Area', options: names.map((a) => ({ value: a, label: a })) },
    ],
    sort: { name: 'sort', label: 'Sort', options: [
      { value: 'ref', label: 'Reference', keys: ['ref'] }, { value: 'code', label: 'Code A–Z', keys: ['code'] }, { value: 'area', label: 'Area', keys: ['area', 'ref'] }] },
    groupsLabel: 'Areas',
    groups: sortedGroups(ctx.groupOf.order, byGroup).map(([g, list]) => ({ label: g, filter: 'group', value: g, count: list.reduce((n, a) => n + areas.get(a).length, 0),
      items: list.map((a) => ({ label: a, filter: 'area', value: a, count: areas.get(a).length })) })),
    columns: [
      { key: 'ref', label: 'Reference', width: 14, cls: 'mono' },
      { key: 'code', label: 'Code', width: 30, cls: 'mono', link: 'to' },
      { key: 'area', label: 'Area', width: 12 },
      { key: 'means', label: 'What it means', cls: 'wrap' },
    ],
    rows,
  });
  return names;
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
export function homeData({ version, counts, urls, headings, shotsDir, categories = null }) {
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
    // data/categories.json: the six category cards and a learning path per role
    categories: categories ? categories.categories.map((c) => ({ key: c.key, title: c.title, line: c.line, icon: c.icon, color: c.color, to: c.to, count: c.modules.length })) : [],
    paths: categories ? categories.roles.map((r) => ({ label: r.label, text: r.text, to: r.to })) : [],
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
  const at = (p) => `/${ctx.version}/${p}`;
  const rows = Object.entries(groups).flatMap(([kind, items]) => items.map((i) => ({ title: i.title, kind: KIND_TITLES[kind] ?? kind,
    section: i.where ? i.where.split(' > ')[0] : '', where: i.where ?? '', intro: i.intro ?? '', to: at(i.path) })))
    .sort((a, b) => a.title.localeCompare(b.title));
  const count = (k, v) => rows.filter((r) => r[k] === v).length;
  const kinds = Object.keys(groups).map((k) => KIND_TITLES[k] ?? k);
  const sections = [...new Set(rows.map((r) => r.section).filter(Boolean))];
  writeListPage(out, 'pages', { title: 'Product pages', description: 'What each page, dialog and setting of the product does.', last_update: lastUpdate(ctx.dates, ...UI_SOURCES) }, {
    base: at('pages'),
    eyebrow: 'Reference',
    title: 'Product pages',
    intro: "What each page, dialog and setting of the product does. Each one's Docs link in the product opens its page here.",
    badges: [`${rows.length} pages`, `${kinds.length} kinds`],
    search: { placeholder: 'Find a page, dialog or setting' },
    searchIn: ['title', 'kind', 'where', 'intro'],
    filters: [
      { name: 'type', key: 'kind', label: 'Type', options: kinds.map((k) => ({ value: k, label: k })) },
      { name: 'section', label: 'Menu section', options: sections.map((s) => ({ value: s, label: s })) },
    ],
    sort: { name: 'sort', label: 'Sort', options: [
      { value: 'title', label: 'Name A–Z', keys: ['title'] }, { value: 'type', label: 'Type', keys: ['kind', 'title'] }, { value: 'menu', label: 'Menu place', keys: ['where', 'title'] }] },
    groupsLabel: 'Kinds and menu sections',
    groups: [
      { label: 'Type', items: kinds.map((k) => ({ label: k, filter: 'type', value: k, count: count('kind', k) })) },
      ...(sections.length ? [{ label: 'Menu section', items: sections.map((s) => ({ label: s, filter: 'section', value: s, count: count('section', s) })) }] : []),
    ],
    columns: [
      { key: 'title', label: 'Name', width: 24, link: 'to' },
      { key: 'kind', label: 'Type', width: 14 },
      { key: 'where', label: 'In the menu', width: 22 },
      { key: 'intro', label: 'What it is for', cls: 'wrap' },
    ],
    rows,
  });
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

// ---------- categories, modules and learning paths ----------
/** A page with no sidebar, title or table of contents, drawn by one component. */
function componentPage(out, path, fields, component, data) {
  const md = front({ ...fields, custom_edit_url: null, hide_title: true, hide_table_of_contents: true })
    .replace(/\n---\n\n$/, '\ndisplayed_sidebar: null\npagination_prev: null\npagination_next: null\n---\n\n')
    + `import ${component} from '@site/src/components/${component}';\n\n<${component} data={${JSON.stringify(data)}} />\n`;
  write(out, path, md, 'mdx');
}

/** The six categories of data/categories.json: a page each (/<key>), a learning path per role (/paths/<role>), and what
 *  the home page and the menu show. A link to a page that was not generated is left out with a warning; one to a
 *  heading the guide does not have keeps the page and drops the heading. */
export function writeCategories(out, file, headings, ctx) {
  if (!existsSync(file)) return null;
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  const urls = pageUrls(out);
  const ids = new Map();
  for (const h of headings) { const u = urlOfOut(h.outRel); if (!ids.has(u)) ids.set(u, new Set()); ids.get(u).add(h.id); }
  const at = (p) => `/${ctx.version}/${p}`.replace(/\/$/, '');
  const roleOf = Object.fromEntries(cfg.roles.map((r) => [r.key, r]));
  const seen = new Set();
  const cats = cfg.categories.map((c) => ({
    key: c.key, title: c.title, icon: c.icon, color: c.color, line: c.line, to: at(c.key),
    modules: c.modules.map((m) => {
      if (seen.has(m.id)) throw new Error(`categories.json: module id ${m.id} is used twice`);
      seen.add(m.id);
      for (const w of m.who) if (!roleOf[w]) throw new Error(`categories.json: ${m.id} names the role ${w}, which is not in roles`);
      const links = [];
      for (const l of m.links) {
        const [page, anchor] = l.to.split('#');
        if (!urls.has(page)) { ctx.warnings.push(`categories.json: ${m.id} links to ${page}, which has no page`); continue; }
        let to = at(page);
        if (anchor) {
          if (ids.has(page) && !ids.get(page).has(anchor)) ctx.warnings.push(`categories.json: ${m.id}: ${page} has no heading #${anchor}`);
          else to += `#${anchor}`;
        }
        links.push({ to, label: l.label });
      }
      return { id: m.id, title: m.title, who: m.who, hosting: m.hosting, what: m.what, steps: m.steps, links, to: `${at(c.key)}#${m.id}` };
    }),
  }));
  const byId = new Map(cats.flatMap((c) => c.modules.map((m) => [m.id, { ...m, category: c.title, categoryKey: c.key, color: c.color, icon: c.icon }])));
  const roles = cfg.roles.map((r) => ({ ...r, to: at(`paths/${r.key}`) }));
  const common = { roles: cfg.roles, hosting: cfg.hosting };
  cats.forEach((c, i) => {
    const next = cats[(i + 1) % cats.length];
    componentPage(out, `${c.key}/index`, { title: c.title, description: c.line }, 'CategoryPage', { ...common, category: c, next: { title: next.title, to: next.to } });
  });
  for (const r of roles) {
    const steps = (cfg.paths[r.key] ?? []).map((id) => {
      if (!byId.has(id)) throw new Error(`categories.json: the ${r.key} path names ${id}, which is no module`);
      return byId.get(id);
    });
    componentPage(out, `paths/${r.key}`, { title: `Learning path: ${r.label}`, description: r.text }, 'PathPage', { ...common, role: r, steps, roleList: roles });
  }
  return { categories: cats.map(({ modules, ...c }) => ({ ...c, modules: modules.map((m) => ({ id: m.id, title: m.title, who: m.who, hosting: m.hosting, to: m.to })) })), roles, hosting: cfg.hosting };
}

// ---------- main ----------
/** "1.0.0-dev" -> "1.0.0"; a release version stays as it is. */
export const releaseOf = (v) => String(v).replace(/-[0-9A-Za-z.-]+$/, '');

export function generate({ platformDir, out = join(APP, 'docs'), ref = 'master', contentDir = join(APP, 'content'), metaDir = APP,
  shotsDir = join(APP, 'static', 'img', 'shots'), shotMap = join(APP, 'shots.json'),
  numbersFile = join(APP, 'data', 'error-numbers.json'), groupsFile = join(APP, 'data', 'groups.json'),
  categoriesFile = join(APP, 'data', 'categories.json') }) {
  const gradle = readFileSync(join(platformDir, 'platform', 'build.gradle.kts'), 'utf8');
  const productVersion = (gradle.match(/version = "([^"]+)"/) ?? [])[1];
  if (!productVersion) throw new Error('No version in platform/build.gradle.kts');
  // a development version (1.0.0-dev) is published as its release (1.0.0): the address customers will use from the
  // release on is the one the site already has; a dev build's Help links (/1.0.0-dev/...) are sent on by
  // src/latest-address.js
  const version = releaseOf(productVersion);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const ctx = { version, dates: gitDates(platformDir), shotsDir, shotMap: readShotMap(shotMap), groupOf: groupNamer(groupsFile), placed: [], warnings: [] };
  const guides = writeGuides(platformDir, out, ref, ctx);
  const uiKeys = collectUiKeys(platformDir);
  const groups = writeUiPages(uiKeys, guides.headings, out, version, ctx);
  writeProductIndex(out, groups, ctx);
  const commands = readCommands(platformDir);
  const toolkits = writeCommands(commands, out, ctx);
  const errors = readErrors(platformDir);
  // fixed references (E-0121-001): new areas and codes are added to data/error-numbers.json, nothing is renumbered
  const numbered = assignNumbers(errors, readNumbers(numbersFile));
  writeNumbers(numbersFile, numbered.numbers);
  ctx.refOf = numbered.refOf;
  const areas = writeErrors(errors, out, ctx);
  if (existsSync(contentDir)) cpSync(contentDir, out, { recursive: true });
  // the categories after the hand-written pages (content/portals/...), so their links can point at them
  const categories = writeCategories(out, categoriesFile, guides.headings, ctx);
  writeFileSync(join(metaDir, 'categories.generated.json'), `${JSON.stringify(categories, null, 1)}\n`);
  // the home page last, so its tiles only point at pages that exist (a hand-written content/index.md replaces it)
  if (!existsSync(join(out, 'index.md'))) {
    const counts = { guides: guides.files.length, ui: uiKeys.size, commands: commands.length, errors: errors.length };
    writeHome(out, homeData({ version, counts, urls: pageUrls(out), headings: guides.headings, shotsDir, categories }), lastUpdate(ctx.dates, 'docs'));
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
  return { version, productVersion, newNumbers: numbered.added, guides: guides.files.length, ui: uiKeys.size, commands: commands.length, errors: errors.length, keys: paths.size, shots: ctx.placed, warnings: ctx.warnings, lastUpdate: ctx.dates.known };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : undefined; };
  const platformDir = opt('platform') ?? process.env.OOA_PLATFORM_DIR;
  if (!platformDir) { console.error('Usage: node scripts/generate.mjs --platform <Platform checkout> [--ref <tag>] [--out docs]'); process.exit(2); }
  const r = generate({ platformDir: resolve(platformDir), ref: opt('ref') ?? 'master', out: opt('out') ? resolve(opt('out')) : undefined });
  console.log(`Docs ${r.version}${r.productVersion !== r.version ? ` (product ${r.productVersion})` : ''}: ${r.guides} guides, ${r.ui} product pages, ${r.commands} commands, ${r.errors} error codes (${r.keys} help addresses).`);
  console.log(`Screenshots placed: ${r.shots.length}. Last updated dates: ${r.lastUpdate ? 'yes' : 'no (the Platform checkout has no history)'}.`);
  if (r.newNumbers.length) console.log(`New error numbers (commit apps/docs/data/error-numbers.json): ${r.newNumbers.length}, for example ${r.newNumbers.slice(0, 3).join(', ')}.`);
  for (const w of r.warnings) console.warn(`Warning: ${w}`);
}
