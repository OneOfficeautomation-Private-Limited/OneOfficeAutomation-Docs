// /go: opens the page or video a Help link of the product asks for, or shows "Coming soon" (links/resolve.mjs).
import { resolve } from './resolve.js';

const q = new URLSearchParams(window.location.search);
const ask = { key: q.get('k'), kind: q.get('kind'), v: q.get('v'), title: q.get('t') };

function show(r) {
  document.getElementById('go-wait').hidden = true;
  document.getElementById('go-kind').textContent = r.kind === 'video' ? 'Video coming soon' : 'Coming soon';
  document.getElementById('go-name').textContent = r.name;
  document.getElementById('go-text').textContent = r.kind === 'video'
    ? 'The video for this is being made. Until then, the documentation explains it step by step.'
    : 'This part of the documentation is being written. It will be here soon.';
  document.getElementById('go-home').href = r.home;
  document.getElementById('go-search').href = r.search;
  document.title = `${r.name} · Coming soon · Docs`;
  document.getElementById('go-soon').hidden = false;
}

fetch('/go/links.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : null), () => null)
  .then((table) => {
    const r = resolve({ ...ask, table });
    if (r.go) window.location.replace(r.go); else show(r);
  });
