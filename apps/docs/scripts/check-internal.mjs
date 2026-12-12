// After both builds: the staff-only section must be complete under dist/internal/, and nothing of it may be anywhere
// else in dist (the public site's pages, scripts and search index are served to every signed-in account).
// Fails the deploy otherwise. Run: node scripts/check-internal.mjs dist
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// words only the internal pages carry (the overview's title, the architecture page's address, a server folder)
const MARKERS = ['Internal documentation (staff only)', 'identity-credentials-access', '/srv/portals/'];

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : [p];
  });
}

export function checkInternal(dist) {
  const problems = [];
  const internal = path.join(dist, 'internal');
  if (!existsSync(path.join(internal, 'index.html'))) problems.push('dist/internal/index.html is missing');
  else {
    const home = readFileSync(path.join(internal, 'index.html'), 'utf8');
    if (!/<meta[^>]*name="robots"[^>]*content="noindex, nofollow"/.test(home)) problems.push('the internal pages are not marked noindex');
    if (!home.includes(MARKERS[0])) problems.push('the internal home page does not carry its title');
  }
  for (const f of files(dist)) {
    const rel = path.relative(dist, f).replace(/\\/g, '/');
    if (rel.startsWith('internal/')) continue;
    if (!/\.(html|js|json|txt|xml|css|map)$/.test(rel)) continue;
    const text = readFileSync(f, 'utf8');
    for (const m of MARKERS) if (text.includes(m)) problems.push(`${rel} (public) contains "${m}"`);
  }
  return problems;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const dist = path.resolve(process.argv[2] ?? 'dist');
  const problems = checkInternal(dist);
  if (problems.length) {
    console.error(`Internal section check failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Internal section check: complete under /internal/, nothing of it in the public site');
}
