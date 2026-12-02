// The product's Help-link rule, copied from platform/ui/src/shell/helpCatalogue.ts (helpPath, commandKey), and the list
// of every Help key the product shows, read from the Platform source. The docs site must have a page at helpPath(key)
// for each one; test/helpkeys.test.mjs keeps the copy in step with the product's own tests.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** "page:activity" → "pages/activity"; "command:excel.open-workbook" → "commands/excel/open-workbook"; "error:RUN.INPUT_MISSING" → "errors/run-input-missing". */
export function helpPath(key) {
  const [kind, ...rest] = key.split(':');
  const name = rest.join(':');
  const slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
  if (kind === 'command') return `commands/${name.split('.').map(slug).join('/')}`;
  return `${kind}s/${slug(name).replace(/\./g, '-')}`;
}

/** A command's key from its action id ("excel/openWorkbook" → "command:excel.open-workbook"). */
export const commandKey = (action) => `command:${action.replace('/', '.').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (n === 'node_modules' || n.startsWith('.')) continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
}

/**
 * Every console page, dialog, Settings section, Create item, Studio tab and Document Automation tab that shows Docs
 * links, with its title and one-line description where the product has them. Commands and errors come from the
 * catalogues (catalog.mjs), not from here.
 */
export function collectUiKeys(platformDir) {
  const src = join(platformDir, 'platform', 'ui', 'src');
  const files = walk(src);
  const text = new Map(files.map((f) => [relative(src, f).replace(/\\/g, '/'), readFileSync(f, 'utf8')]));
  const keys = new Map();
  const add = (key, info = {}) => keys.set(key, { ...(keys.get(key) ?? {}), ...Object.fromEntries(Object.entries(info).filter(([, v]) => v)) });

  // menu labels: { id: "activity", label: "Agent Activity" ... } in shell/menu.ts and modules/*/module.ts
  const labels = new Map();
  for (const [f, t] of text) {
    if (!(f === 'shell/menu.ts' || /^modules\/[^/]+\/module\.ts$/.test(f))) continue;
    // modules write their pages with quoted keys: page: {"id": "chat", "label": "One Chat"}
    for (const m of t.matchAll(/\{\s*"?id"?:\s*"([a-z0-9-]+)",\s*"?label"?:\s*"([^"]+)"/g)) if (!labels.has(m[1])) labels.set(m[1], m[2]);
  }
  // groups: which menu entry and section a page is in
  const menu = text.get('shell/menu.ts') ?? '';
  const sections = new Map([...menu.matchAll(/\{\s*id:\s*"([a-z]+)",\s*label:\s*"([^"]+)",\s*color:/g)].map((m) => [m[1], m[2]]));
  const groupOf = new Map();
  for (const m of menu.matchAll(/\{\s*id:\s*"g-[a-z0-9-]+",\s*label:\s*"([^"]+)",\s*icon:\s*"[^"]+",\s*section:\s*"([a-z]+)",\s*pages:\s*\[([^\]]*)\]/g))
    for (const p of m[3].matchAll(/"([a-z0-9-]+)"/g)) groupOf.set(p[1], `${sections.get(m[2]) ?? m[2]} > ${m[1]}`);

  // one-line descriptions: PAGE_INTROS in shell/PageIntro.tsx
  const intros = new Map([...(text.get('shell/PageIntro.tsx') ?? '').matchAll(/"((?:page|docs|studio):[a-z0-9-]+)":\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));

  // every literal key anywhere in the UI ("studio:agents-" + tab is a prefix, not a key)
  for (const t of text.values()) for (const m of t.matchAll(/"((?:page|dialog|docs|studio):[a-z0-9-]*[a-z0-9])"/g)) add(m[1]);
  for (const k of intros.keys()) add(k);
  // menu pages always show their Docs link: the pages of the menu's groups, and the pages modules add
  const modulePages = new Set();
  for (const [f, t] of text) if (/^modules\/[^/]+\/module\.ts$/.test(f)) for (const m of t.matchAll(/\{\s*"?id"?:\s*"([a-z0-9-]+)",\s*"?label"?:/g)) modulePages.add(m[1]);
  for (const id of new Set([...groupOf.keys(), ...modulePages])) add(`page:${id}`);
  // Settings sections: k={"setting:" + current.id}
  for (const m of (text.get('console/Settings.tsx') ?? '').matchAll(/\{\s*id:\s*"([a-z0-9-]+)",\s*title:\s*"([^"]+)"/g))
    if (!keys.has(`setting:${m[1]}`)) add(`setting:${m[1]}`, { title: m[2] });
  // Create items: k={"item:" + type.kind}
  for (const m of (text.get('studio/itemTypes.ts') ?? '').matchAll(/\{\s*kind:\s*"([A-Za-z]+)",\s*name:\s*"([^"]+)",\s*description:\s*"([^"]+)"/g))
    add(`item:${m[1]}`, { title: m[2], intro: m[3] });

  for (const [k, v] of keys) {
    const [kind, id] = k.split(':');
    if (kind === 'page') add(k, { title: labels.get(id), where: groupOf.get(id) });
    if (intros.has(k)) add(k, { intro: intros.get(k) });
    if (!keys.get(k).title) add(k, { title: titleFrom(kind, id) });
    void v;
  }
  return keys;
}

const DA_TABS = { overview: 'Overview', inbox: 'Inbox', processes: 'Processes', types: 'Document types', refdata: 'Reference data', engines: 'Engines', testlab: 'Test lab' };
function titleFrom(kind, id) {
  if (kind === 'docs') return `Document Automation: ${DA_TABS[id] ?? cap(id)}`;
  if (kind === 'studio') return id === 'agents-public' ? 'Agents: Public tab' : id === 'agents-private' ? 'Agents: Private tab' : cap(id);
  if (kind === 'dialog') return `${cap(id.replace(/-/g, ' '))} dialog`;
  return cap(id.replace(/-/g, ' '));
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
