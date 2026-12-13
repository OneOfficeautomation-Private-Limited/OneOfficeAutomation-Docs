// The reader's choices on the docs portal: their role (Business user, Builder, ...) and where their One CommandCenter
// runs (on their servers or hosted), set in the menu (src/theme/Navbar) and used by the category and path pages to
// show the modules that fit. Kept in this browser only (localStorage); nothing is sent anywhere. Also: the category
// icons and the modules a reader has ticked as done on a learning path.
import React, { useEffect, useState } from 'react';

const KEYS = { role: 'ooa_docs_role', hosting: 'ooa_docs_hosting', done: 'ooa_docs_done' };
const EVENT = 'ooa-docs-prefs';
const read = (k) => { try { return window.localStorage.getItem(KEYS[k]) ?? ''; } catch { return ''; } };
const store = (k, v) => {
  try { if (v) window.localStorage.setItem(KEYS[k], v); else window.localStorage.removeItem(KEYS[k]); } catch { /* private mode: for this page only */ }
  window.dispatchEvent(new Event(EVENT));
};

/** { role, hosting, done (Set of module ids), setRole, setHosting, toggleDone }; '' means every role / both. */
export function usePrefs() {
  const [p, setP] = useState({ role: '', hosting: '', done: '' });
  useEffect(() => {
    const load = () => setP({ role: read('role'), hosting: read('hosting'), done: read('done') });
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener('storage', load);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener('storage', load); };
  }, []);
  const done = new Set(p.done ? p.done.split(',') : []);
  return {
    role: p.role, hosting: p.hosting, done,
    setRole: (v) => store('role', v),
    setHosting: (v) => store('hosting', v),
    toggleDone: (id) => { const d = new Set(done); if (d.has(id)) d.delete(id); else d.add(id); store('done', Array.from(d).join(',')); },
  };
}

/** Whether a module fits the reader's choices. */
export const fits = (m, { role, hosting }) => (!role || m.who.includes(role)) && (!hosting || m.hosting === 'both' || m.hosting === hosting);

/** The categories' own icons (24 px grid, stroke). */
const CAT_ICONS = {
  toolbox: <><path d="M3 7h18v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" /><path d="M3 12h18" /><path d="M10 12v2h4v-2" /></>,
  blocks: <><rect x="4" y="14" width="7" height="7" rx="1" /><rect x="13" y="14" width="7" height="7" rx="1" /><rect x="8.5" y="3" width="7" height="7" rx="1" /></>,
  play: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" /></>,
  lock: <><path d="M6 11V8a6 6 0 0 1 12 0v3" /><rect x="5" y="11" width="14" height="10" rx="1.5" /><path d="M9.5 16l2 2 3.5-3.5" /></>,
  gauge: <><path d="M4 18a8 8 0 1 1 16 0" /><path d="M12 18l4-5" /><path d="M7 18h.01M17 18h.01" /></>,
  tiles: <><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><path d="M16.5 13v7M13 16.5h7" /></>,
};
export function CatIcon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{CAT_ICONS[name] ?? CAT_ICONS.tiles}</svg>;
}

/** `code` in module texts. */
export function Text({ children }) {
  return String(children).split(/(`[^`]+`)/).map((part, i) => (part.startsWith('`') && part.endsWith('`') && part.length > 1
    ? <code key={i}>{part.slice(1, -1)}</code> : <React.Fragment key={i}>{part}</React.Fragment>));
}
