// A tiny client for One CommandCenter's API, used by the sample-data and screenshot scripts (local servers only).
export function client(base) {
  let cookie = '';
  async function call(method, route, body, prefix = '/api/') {
    const headers = {};
    if (method !== 'GET') headers['X-OOA-Request'] = '1';
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(base + prefix + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    const set = res.headers.getSetCookie?.() ?? [];
    if (set.length) {
      const jar = new Map(cookie.split('; ').filter(Boolean).map((c) => [c.split('=')[0], c]));
      for (const s of set) { const kv = s.split(';')[0]; jar.set(kv.split('=')[0], kv); }
      cookie = [...jar.values()].join('; ');
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 200) }; }
    if (!res.ok) { const e = new Error(`${method} ${prefix}${route}: ${res.status} ${JSON.stringify(data.error ?? data).slice(0, 300)}`); e.status = res.status; e.data = data; throw e; }
    return data;
  }
  return {
    call,
    get: (r) => call('GET', r), post: (r, b) => call('POST', r, b ?? {}), put: (r, b) => call('PUT', r, b), patch: (r, b) => call('PATCH', r, b),
    studio: (method, r, b) => call(method, r, b, '/studio/api/'),
    cookie: () => cookie,
  };
}
