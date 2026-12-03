import { client } from './api.mjs';
const c = client('http://localhost:8795'); await c.post('auth/login', { username: 'admin', password: process.argv[2] });
for (const [n, v, t] of [['company_name', 'Brightwater Trading', 'text'], ['finance_mailbox', 'invoices@brightwater.example', 'text'], ['approval_limit', 5000, 'number']])
  try { await c.put('globals/' + n, { value: v, changeable: false, type: t }); console.log('ok', n); } catch (e) { console.log(e.message.slice(0, 150)); }
