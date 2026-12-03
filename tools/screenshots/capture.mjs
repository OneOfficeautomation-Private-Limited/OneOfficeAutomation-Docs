// Screenshots of One CommandCenter for the docs and portals. Drives a hidden Edge/Chrome over the DevTools protocol.
// LOCAL throw-away server with sample data only:
//   node capture.mjs <base url> <admin password> <out dir> [browser exe]
// Writes <out>/<name>.png at 1440x900 for every page in PAGES, plus a few named views.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { client } from './api.mjs';

const [, , base = 'http://localhost:8795', password, out = 'shots', exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'] = process.argv;
const W = 1440, H = 900;
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

// console pages: the address is /next/#/<id>; the file is page-<id>.png (the docs' Help key page:<id>)
const PAGES = ['activity', 'alert-rules', 'alerts', 'aliases', 'apitasks', 'apps', 'audit', 'automation', 'business', 'chat', 'connections',
  'credentials', 'data', 'devices', 'docautomation', 'events', 'globals', 'governance', 'ideas', 'inbox', 'insights', 'knowledge', 'licenses',
  'locks', 'operations', 'policies', 'queues', 'roles', 'runner-status', 'savedconn', 'schedules', 'settings', 'setup', 'skills', 'status',
  'teams', 'templates', 'toolkits', 'triggers', 'upcoming', 'users', 'workflows'];
// named views the portals use
const NAMED = { 'console-overview': '/next/#/insights', agents: '/next/#/automation', runs: '/next/#/activity', 'templates-store': '/next/#/templates', documents: '/next/#/docautomation' };

const api = client(base);
await api.post('auth/login', { username: 'admin', password });
const session = api.cookie().split('; ').map((kv) => { const i = kv.indexOf('='); return { name: kv.slice(0, i), value: kv.slice(i + 1) }; });

const profile = mkdtempSync(join(tmpdir(), 'ooa-shots-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) { await sleep(250); try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page'); } catch { /* starting */ } }
if (!target) throw new Error('The browser did not start');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const waiting = new Map();
ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } });
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, (d) => d.error ? reject(new Error(method + ': ' + d.error.message)) : resolve(d.result)); ws.send(JSON.stringify({ id, method, params })); });

await send('Page.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const host = new URL(base).hostname;
for (const c of session) await send('Network.setCookie', { name: c.name, value: c.value, domain: host, path: '/', httpOnly: true });
mkdirSync(out, { recursive: true });

async function shoot(name, path, settle = 2500) {
  if (only && !only.has(name)) return;
  await send('Page.navigate', { url: 'about:blank' });
  await sleep(150);
  await send('Page.navigate', { url: base + path });
  await sleep(settle);
  // hide the blinking caret and any toast that would date the picture
  await send('Runtime.evaluate', { expression: "document.querySelectorAll('[role=status],.toast').forEach(e=>e.remove());document.activeElement&&document.activeElement.blur&&document.activeElement.blur();" });
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
  writeFileSync(join(out, name + '.png'), Buffer.from(data, 'base64'));
  console.log('saved', name);
}

for (const [name, path] of Object.entries(NAMED)) await shoot(name, path);
for (const p of PAGES) await shoot('page-' + p, '/next/#/' + p);
// Studio: open "Invoice intake" in the editor (click the Finance folder, then double-click the agent)
const clickText = (text, dbl) => `(()=>{const el=[...document.querySelectorAll('button,a,[role=treeitem],[role=row],td,span,div')].filter(e=>e.children.length<4&&e.textContent.trim()===${JSON.stringify(text)}).pop();if(!el)return 'missing';el.scrollIntoView();const o={bubbles:true,view:window};el.dispatchEvent(new MouseEvent('mousedown',o));el.dispatchEvent(new MouseEvent('mouseup',o));el.dispatchEvent(new MouseEvent('click',o));${dbl ? "el.dispatchEvent(new MouseEvent('dblclick',o));" : ''}return 'ok';})()`;
async function studio(name, steps) {
  if (only && !only.has(name)) return;
  await send('Page.navigate', { url: 'about:blank' }); await sleep(150);
  await send('Page.navigate', { url: base + '/studio/' }); await sleep(4000);
  for (const [text, dbl, wait] of steps) { const r = await send('Runtime.evaluate', { expression: clickText(text, dbl), returnByValue: true }); console.log(name, text, r.result.value); await sleep(wait); }
  await send('Runtime.evaluate', { expression: "document.activeElement&&document.activeElement.blur&&document.activeElement.blur();" });
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
  writeFileSync(join(out, name + '.png'), Buffer.from(data, 'base64')); console.log('saved', name);
}
await studio('studio', [['Finance', false, 1500], ['Invoice intake', true, 4000]]);
ws.close(); browser.kill();
