// Second part of the screenshot sample data: one agent that fails on purpose, runs, schedules, queues, credential
// folders and global values. node seed2.mjs <base url> <workspace dir> <admin password>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { client } from './api.mjs';

const [, , base = 'http://localhost:8795', ws, password] = process.argv;
const c = client(base);
await c.post('auth/login', { username: 'admin', password });
const ok = async (label, p) => { try { const r = await p; console.log('ok  ', label); return r; } catch (e) { console.log('SKIP', label, '-', e.message.slice(0, 200)); return null; } };
const dev = (await c.get('devices')).devices[0];

// the one that fails: a supplier statement that is not there
mkdirSync(join(ws, 'Finance'), { recursive: true });
writeFileSync(join(ws, 'Finance/Payment reminders.flow.json'), JSON.stringify({
  $schema: 'https://schemas.oneofficeautomation.com/flow/v1.json', kind: 'TaskBot', id: 'Payment_reminders', name: 'Payment reminders',
  description: 'Sends polite reminders for invoices that are past their due date.',
  variables: [{ name: 'statement', type: 'String', direction: 'local', description: 'The supplier statement.' }],
  steps: [
    { id: 's1', action: 'ooa.log/log_to_command_center', args: { message: 'Payment reminders: reading the open items', level: 'INFO', source: 'finance' } },
    { id: 's2', action: 'core/delay', args: { seconds: 2, unit: 'seconds' } },
    { id: 's3', action: 'ooa.file/read_text', args: { path: 'C:\\Brightwater\\inbox\\open-items.csv' }, out: { text: 'statement' } },
  ],
  tags: ['finance'],
}, null, 2));
await ok('studio connected', c.studio('POST', 'cr/connect', { url: base, username: 'admin', password, code: '' }));
await ok('check in Payment reminders', c.studio('POST', 'cr/checkin', { local: 'Finance/Payment reminders.flow.json', comment: 'First version', production: true }));

const agents = ['Finance/Invoice intake', 'Finance/Payment reminders', 'Finance/Month-end close checklist', 'Human resources/New joiner set-up',
  'Human resources/Leave balance report', 'Sales/Order to invoice', 'Customer service/Ticket triage', 'IT/Password expiry notice'];
const pathOf = async (name) => {
  for (const p of [name, name + '.flow.json']) { const r = await c.post('runs', { bot_path: p, device_id: dev.id, inputs: {} }).catch((e) => e); if (!(r instanceof Error)) return { p, r }; if (!/not found|NOT_FOUND|unknown/i.test(r.message)) { console.log('run', p, r.message.slice(0, 200)); } }
  return null;
};
// runs: three rounds so History and Home have something to show
let botPath = {};
for (let round = 0; round < 3; round++) {
  for (const a of agents) {
    if (botPath[a] === undefined) { const f = await pathOf(a); botPath[a] = f?.p ?? null; if (f) console.log('ok   run', a, '->', f.r.run_id); continue; }
    if (botPath[a]) await ok(`run ${a} (${round + 1})`, c.post('runs', { bot_path: botPath[a], device_id: dev.id, inputs: {} }));
  }
}
console.log('paths', JSON.stringify(botPath));

// schedules
const live = Object.values(botPath).filter(Boolean);
const sched = [
  ['Nightly invoice intake', botPath['Finance/Invoice intake'], { kind: 'daily', at_time: '02:00' }],
  ['Weekday ticket triage', botPath['Customer service/Ticket triage'], { kind: 'weekly', at_time: '07:30', days: 'MON,TUE,WED,THU,FRI' }],
  ['Monday leave report', botPath['Human resources/Leave balance report'], { kind: 'weekly', at_time: '08:00', days: 'MON' }],
  ['Password notices every 4 hours', botPath['IT/Password expiry notice'], { kind: 'every', every_minutes: 240 }],
];
for (const [name, bot, t] of sched) if (bot) await ok('schedule ' + name, c.post('schedules', { name, bot_path: bot, run_as: null, time_zone: 'Europe/London', holiday_calendar: null, missed_runs: 'skip', overlap: 'skip', inputs: {}, device_id: dev.id, pool_id: null, ...t }));

// queues
for (const [name, d, bot] of [['Supplier invoices', 'Invoices waiting to be checked and filed', botPath['Finance/Invoice intake']], ['New joiners', 'People starting in the next 30 days', botPath['Human resources/New joiner set-up']], ['Support tickets', 'New tickets to sort', botPath['Customer service/Ticket triage']]])
  await ok('queue ' + name, c.post('queues', { name, description: d, bot_path: bot ?? null, pool_id: null }));

// credential folders (names only, no secrets) and global values
for (const [n, d] of [['Finance systems', 'Sign-ins for the accounting system and bank portal'], ['HR systems', 'Sign-ins for the HR and payroll systems']])
  await ok('locker ' + n, c.post('lockers', { name: n, description: d, consumers: '' }));
for (const [name, value, d] of [['company_name', 'Brightwater Trading', 'Shown in letters and e-mails'], ['finance_mailbox', 'invoices@brightwater.example', 'Where suppliers send invoices'], ['approval_limit', '5000', 'Invoices above this need a second approver']])
  await ok('global ' + name, c.post('globals', { name, value, type: 'String', description: d }));
console.log('live agents:', live.length);
