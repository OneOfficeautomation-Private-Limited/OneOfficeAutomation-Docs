// Written by scripts/generate.mjs (guides, product pages, toolkits, error areas). Each command and error page shows the
// sidebar of its kind (displayed_sidebar) without being listed in it, so every page stays light.
import { readFileSync } from 'node:fs';

export default JSON.parse(readFileSync(new URL('./sidebars.generated.json', import.meta.url), 'utf8'));
