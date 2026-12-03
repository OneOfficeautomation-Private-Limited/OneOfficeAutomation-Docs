import { client } from './api.mjs';
const c = client('http://localhost:8795'); await c.post('auth/login', { username: 'admin', password: process.argv[2] });
for (const [n, d] of [['finance-systems', 'Sign-ins for the accounting system and bank portal'], ['hr-systems', 'Sign-ins for the HR and payroll systems']])
  try { await c.post('lockers', { name: n, description: d, consumers: '' }); console.log('ok', n); } catch (e) { console.log(e.message.slice(0, 150)); }
