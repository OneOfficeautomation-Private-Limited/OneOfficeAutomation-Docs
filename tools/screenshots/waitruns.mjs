import { client } from './api.mjs';
const c = client('http://localhost:8795'); await c.post('auth/login', { username: 'admin', password: process.argv[2] });
for (let i = 0; i < 90; i++) { const d = await c.get('dashboard'); if (d.running + d.queued === 0) { console.log('done', JSON.stringify({ ok: d.success_24h, failed: d.failed_24h })); process.exit(0); } await new Promise((r) => setTimeout(r, 5000)); }
console.log('still running');
