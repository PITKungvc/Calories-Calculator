import test from 'node:test';
import assert from 'node:assert/strict';
import sync from '../api/sync.js';
import summary from '../api/summary.js';
import quicklog from '../api/quicklog.js';
import widget from '../api/widget.js';
import analyze from '../api/analyze.js';
import chat from '../api/chat.js';

function mockRes() {
  return {
    code: 0, body: null, headersSent: false,
    setHeader() {}, writeHead(c) { this.code = c; }, write() {}, end() { return this; },
    status(c) { this.code = c; return this; },
    json(o) { this.body = o; return this; },
    send(o) { this.body = o; return this; }
  };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

let calls = [];
let used = 1;
test.beforeEach(() => {
  process.env.ACCESS_TOKEN = 'tok';
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
  process.env.OWNER_EMAIL = 'owner@x.com';
  process.env.GEMINI_API_KEY = 'g';
  delete process.env.SUPABASE_ANON_KEY;
  used = 1;
  calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    calls.push({ url: u, opts });
    if (u.includes('/auth/v1/user')) return json({ id: 'A', email: 'a@x.com' });
    if (u.includes('calsnap_allowed')) return json([{ email: 'a@x.com' }]);
    if (u.includes('rpc/calsnap_use')) return json(used);
    if (u.includes('calsnap_backup')) return json([]);
    if (u.includes('generativelanguage')) return json({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] });
    if (u.includes('/api/analyze')) return json({ name: 'x', calories: 1 });
    throw new Error('unexpected ' + u);
  };
});

const friend = { authorization: 'Bearer jwt' };
const owner = { 'x-calsnap-token': 'tok' };
const call = async (handler, method, headers, body, query = {}) => {
  const res = mockRes();
  await handler({ method, headers: { host: 'app.test', ...headers }, body, query, socket: {} }, res);
  return res;
};
const gemini = () => calls.filter(c => c.url.includes('generativelanguage'));
const backup = () => calls.filter(c => c.url.includes('calsnap_backup'));

test('sync GET reads only own rows and says not owner', async () => {
  const res = await call(sync, 'GET', friend);
  assert.equal(res.code, 200);
  assert.equal(res.body.isOwner, false);
  const ids = backup().map(c => decodeURIComponent(c.url.match(/id=eq\.([^&]+)/)[1])).sort();
  assert.deepEqual(ids, ['inbox:A', 'u:A']);
});

test('sync POST writes own row even if body names another', async () => {
  await call(sync, 'POST', friend, { id: 'main', rowId: 'main', data: { k: 'v' } });
  const writes = backup().filter(c => c.opts.method === 'POST');
  assert.equal(writes.length, 1);
  assert.equal(JSON.parse(writes[0].opts.body).id, 'u:A');
});

test('summary, quicklog, widget are owner only', async () => {
  assert.equal((await call(summary, 'GET', friend)).code, 403);
  assert.equal((await call(quicklog, 'POST', friend, { text: 'x' })).code, 403);
  assert.equal((await call(widget, 'GET', friend)).code, 403);
  assert.equal((await call(widget, 'POST', friend, {})).code, 403);
  assert.equal(backup().length, 0);
});

test('widget without identity -> 401 even when ACCESS_TOKEN unset', async () => {
  delete process.env.ACCESS_TOKEN;
  assert.equal((await call(widget, 'GET', {})).code, 401);
  assert.equal((await call(widget, 'POST', {}, {})).code, 401);
});

test('analyze and chat over quota -> 429, Gemini not called', async () => {
  used = 31;
  assert.equal((await call(analyze, 'POST', friend, { text: 'ข้าว' })).code, 429);
  assert.equal((await call(chat, 'POST', friend, { messages: [{ role: 'user', content: 'hi' }] })).code, 429);
  assert.equal(gemini().length, 0);
});

test('bad input does not consume quota', async () => {
  assert.equal((await call(analyze, 'POST', friend, {})).code, 400);
  assert.equal((await call(chat, 'POST', friend, { messages: [] })).code, 400);
  assert.equal(calls.filter(c => c.url.includes('rpc/')).length, 0);
});

test('chat with own apiKey needs identity but no quota', async () => {
  const body = { apiKey: 'mine', messages: [{ role: 'user', content: 'hi' }] };
  assert.equal((await call(chat, 'POST', {}, body)).code, 401);
  used = 99;
  assert.equal((await call(chat, 'POST', friend, body)).code, 200);
  assert.equal(calls.filter(c => c.url.includes('rpc/')).length, 0);
});

test('quicklog forwards owner token to analyze', async () => {
  const res = await call(quicklog, 'POST', owner, { text: 'ข้าว' });
  assert.equal(res.code, 200);
  const inner = calls.find(c => c.url.includes('/api/analyze'));
  assert.equal(inner.opts.headers['x-calsnap-token'], 'tok');
});

for (const [name, handler, body] of [
  ['analyze', analyze, { text: 'rice', model: 'gemini-3.8-flash' }],
  ['chat', chat, { messages: [{ role: 'user', content: 'hi' }], model: 'gemini-3.8-flash' }]
]) {
  test(`${name} falls back to a lite model right after the chosen one fails`, async () => {
    const base = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      const res = await base(url, opts);
      return String(url).includes('3.8-flash') ? json({ error: { message: 'busy' } }, 503) : res;
    };
    await call(handler, 'POST', owner, body);
    assert.match(gemini()[1].url, /flash-lite/);
  });

  test(`${name} answers with JSON before the 30s function limit when Gemini hangs`, async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const base = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      const res = await base(url, opts);
      if (!String(url).includes('generativelanguage')) return res;
      return new Promise((_, reject) => opts.signal.addEventListener('abort', () =>
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    };
    let done = null;
    const pending = call(handler, 'POST', owner, body).then(r => { done = r; });
    let elapsed = 0;
    while (!done && elapsed < 60000) {
      await new Promise(r => setImmediate(r));
      t.mock.timers.tick(500);
      elapsed += 500;
    }
    await pending;
    assert.equal(done.code, 503);
    assert.ok(elapsed < 29000, `took ${elapsed}ms`);
  });
}

for (const [name, handler, body] of [
  ['analyze', analyze, { text: 'rice' }],
  ['chat', chat, { messages: [{ role: 'user', content: 'hi' }] }]
]) {
  test(`${name} uses gemini-4-hydrogen when no model is sent`, async () => {
    await call(handler, 'POST', owner, body);
    assert.match(gemini()[0].url, /gemini-4-hydrogen/);
  });
}
