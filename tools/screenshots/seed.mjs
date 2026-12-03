// Sample data for product screenshots: a made-up company ("Brightwater Trading"), never real people or data.
// Run against a LOCAL, throw-away One CommandCenter only:  node seed.mjs <base url> <workspace dir> <admin password>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { client } from './api.mjs';

const [, , base = 'http://localhost:8795', ws, password] = process.argv;
const c = client(base);
await c.post('auth/login', { username: 'admin', password });
const ok = async (label, p) => { try { const r = await p; console.log('ok  ', label); return r; } catch (e) { console.log('SKIP', label, '-', e.message.slice(0, 160)); return null; } };

// The runner on this computer gets a sample name (the real computer name must not show in pictures).
const dev = (await c.get('devices')).devices[0];
if (dev) await ok('runner name', c.patch('devices/' + dev.id, { name: 'BW-RUNNER-01' }));

// People, teams, folders
const roles = await c.get('roles');
console.log('roles:', JSON.stringify(roles.roles?.map?.((r) => r.name ?? r.id) ?? Object.keys(roles)).slice(0, 300));
const people = [
  ['priya.raman', 'Priya Raman'], ['daniel.osei', 'Daniel Osei'], ['lena.hartmann', 'Lena Hartmann'],
  ['marco.silva', 'Marco Silva'], ['aisha.khan', 'Aisha Khan'], ['tom.becker', 'Tom Becker'],
];
for (const [u, n] of people) await ok('user ' + u, c.post('users', { username: u, display_name: n, role: 'admin' === u ? 'admin' : (roles.roles?.find?.((r) => /creator|developer/i.test(r.name ?? r.id))?.id ?? 'bot_creator') }));
for (const [n, d] of [['finance-operations', 'Invoices, payments and month-end close'], ['people-services', 'Onboarding, leave and payroll requests'], ['customer-care', 'Tickets, replies and follow-ups']])
  await ok('team ' + n, c.post('teams', { name: n, description: d }));
for (const [p, d] of [['Finance', 'Accounts payable and receivable'], ['Human resources', 'People and payroll'], ['Sales', 'Orders and quotes'], ['Customer service', 'Tickets and replies'], ['IT', 'Accounts and access']])
  await ok('folder ' + p, c.post('repo/folders', { path: p, description: d }));

// Agents: small, safe flows (log, wait, date), written to the workspace and checked in
const agents = [
  ['Finance', 'Invoice intake', 'Reads new supplier invoices, checks totals and files them for approval.', 3],
  ['Finance', 'Payment reminders', 'Sends polite reminders for invoices that are past their due date.', 2],
  ['Finance', 'Month-end close checklist', 'Runs the month-end checks and posts a summary to the finance team.', 4],
  ['Human resources', 'New joiner set-up', 'Creates accounts, sends the welcome pack and books the first week.', 3],
  ['Human resources', 'Leave balance report', 'Builds the weekly leave balance report for team leads.', 2],
  ['Sales', 'Order to invoice', 'Turns approved sales orders into invoices in the finance system.', 3],
  ['Customer service', 'Ticket triage', 'Sorts new tickets by topic and urgency and drafts a first reply.', 2],
  ['IT', 'Password expiry notice', 'Warns people a week before their password expires.', 1],
];
const flow = (folder, name, description, secs, fail) => ({
  $schema: 'https://schemas.oneofficeautomation.com/flow/v1.json', kind: 'TaskBot', id: name.replace(/\W+/g, '_'), name, description,
  variables: [{ name: 'today', type: 'DateTime', direction: 'local', description: 'When this run started.' }],
  steps: [
    { id: 's1', action: 'ooa.datetime/now', args: {}, out: { value: 'today' } },
    { id: 's2', action: 'ooa.log/log_to_command_center', args: { message: `${name}: started`, level: 'INFO', source: folder.toLowerCase().replace(/\W+/g, '-') } },
    { id: 's3', action: 'core/delay', args: { seconds: secs, unit: 'seconds' } },
    ...(fail ? [{ id: 's4', action: 'ooa.file/read', args: { path: 'C:\\Brightwater\\inbox\\missing-statement.csv' } }] : []),
    { id: 's5', action: 'ooa.log/log_to_command_center', args: { message: `${name}: finished`, level: 'INFO' } },
  ],
  tags: [folder.toLowerCase()],
});
await ok('studio connected', c.studio('POST', 'cr/connect', { url: base, username: 'admin', password, code: '' }));
const paths = [];
for (const [folder, name, desc, secs] of agents) {
  mkdirSync(join(ws, folder), { recursive: true });
  const local = `${folder}/${name}.flow.json`;
  writeFileSync(join(ws, local), JSON.stringify(flow(folder, name, desc, secs, name === 'Payment reminders'), null, 2));
  const r = await ok('check in ' + local, c.studio('POST', 'cr/checkin', { local, comment: 'First version', production: true }));
  if (r) paths.push(r.path ?? r.bot_path ?? local.replace(/\.flow\.json$/, ''));
}
console.log('agent paths:', JSON.stringify(paths));
writeFileSync(join(ws, '..', 'seed-result.json'), JSON.stringify({ device: dev?.id, paths }, null, 2));
