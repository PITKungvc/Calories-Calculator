import test from 'node:test';
import assert from 'node:assert/strict';
import admin from '../api/admin.js';

function mockRes() {
  return {
    code: 0,
    body: null,
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.code = c; return this; },
    json(o) { this.body = o; return this; }
  };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

let calls = [];
let authUsers = [];
let allowedRows = [];
let usageRows = [];
let deletedBackupIds = [];
let failNext = null;

test.beforeEach(() => {
  process.env.ACCESS_TOKEN = 'tok';
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
  process.env.OWNER_EMAIL = 'Owner@X.com';
  process.env.ADMIN_RESET_PIN = '1234';
  delete process.env.DAILY_AI_LIMIT;

  calls = [];
  deletedBackupIds = [];
  failNext = null;
  authUsers = [
    {
      id: 'owner-1',
      email: 'owner@x.com',
      created_at: '2026-12-08T18:59:35Z',
      last_sign_in_at: '2026-12-26T05:00:00Z',
      user_metadata: { full_name: 'Owner Name' }
    },
    {
      id: 'u-allowed',
      email: 'friend@x.com',
      created_at: '2026-12-20T10:00:00Z',
      last_sign_in_at: '2026-12-26T12:00:00Z',
      user_metadata: { full_name: 'Friend User' }
    },
    {
      id: 'u-pending',
      email: 'newbie@x.com',
      created_at: '2026-12-26T15:18:45Z',
      last_sign_in_at: '2026-12-26T15:18:56Z',
      user_metadata: { name: 'Newbie User' }
    }
  ];
  allowedRows = [
    { email: 'friend@x.com' },
    { email: 'preapproved@x.com' }
  ];
  usageRows = [
    { user_key: 'u-allowed', count: 7 }
  ];

  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    const method = (opts.method || 'GET').toUpperCase();
    calls.push({ url: u, method, opts });

    if (failNext && u.includes(failNext)) {
      return new Response('boom', { status: 500 });
    }
    if (u.includes('/auth/v1/user')) {
      if (opts.headers?.Authorization === 'Bearer owner-jwt') {
        return json({ id: 'owner-1', email: 'owner@x.com' });
      }
      return json({ id: 'u-allowed', email: 'friend@x.com' });
    }
    if (u.includes('/auth/v1/admin/users')) {
      return json({ users: authUsers });
    }
    if (u.includes('/rest/v1/calsnap_allowed')) {
      if (method === 'GET') {
        if (u.includes('email=eq.')) {
          const m = u.match(/email=eq\.([^&]+)/);
          const target = m ? decodeURIComponent(m[1]) : '';
          return json(allowedRows.filter(r => r.email === target));
        }
        return json(allowedRows);
      }
      if (method === 'POST') {
        const body = JSON.parse(opts.body);
        if (!allowedRows.some(r => r.email === body.email)) {
          allowedRows.push({ email: body.email });
        }
        return new Response('', { status: 201 });
      }
      if (method === 'DELETE') {
        const m = u.match(/email=eq\.([^&]+)/);
        const target = m ? decodeURIComponent(m[1]) : '';
        allowedRows = allowedRows.filter(r => r.email !== target);
        return new Response(null, { status: 204 });
      }
    }
    if (u.includes('/rest/v1/calsnap_usage')) {
      return json(usageRows);
    }
    if (u.includes('/rest/v1/calsnap_backup') && method === 'DELETE') {
      const m = u.match(/id=eq\.([^&]+)/);
      if (m) deletedBackupIds.push(decodeURIComponent(m[1]));
      return new Response(null, { status: 204 });
    }
    throw new Error('unexpected ' + method + ' ' + u);
  };
});

const owner = { 'x-calsnap-token': 'tok' };
const ownerGoogle = { authorization: 'Bearer owner-jwt' };
const friend = { authorization: 'Bearer friend-jwt' };

const call = async (method, headers, body, query = {}) => {
  const res = mockRes();
  await admin({ method, headers, body, query }, res);
  return res;
};

test('admin rejects unauthenticated requests with 401', async () => {
  assert.equal((await call('GET', {})).code, 401);
  assert.equal((await call('POST', {}, { email: 'a@b.com' })).code, 401);
  assert.equal((await call('DELETE', {}, { email: 'a@b.com' })).code, 401);
  assert.equal(calls.filter(c => c.url.includes('/admin/users')).length, 0);
});

test('admin rejects allowed non-owner users with 403 without calling admin APIs', async () => {
  assert.equal((await call('GET', friend)).code, 403);
  assert.equal((await call('POST', friend, { email: 'x@y.com' })).code, 403);
  assert.equal((await call('DELETE', friend, { email: 'friend@x.com' })).code, 403);
  assert.equal(calls.filter(c => c.url.includes('/admin/users')).length, 0);
});

test('admin GET splits pending and allowed users, excludes owner, includes today usage and preapproved users', async () => {
  process.env.DAILY_AI_LIMIT = '40';
  const res = await call('GET', ownerGoogle);
  assert.equal(res.code, 200);
  assert.equal(res.body.dailyLimit, 40);
  assert.match(res.body.today, /^\d{4}-\d{2}-\d{2}$/);

  assert.equal(res.body.pending.length, 1);
  assert.equal(res.body.pending[0].email, 'newbie@x.com');
  assert.equal(res.body.pending[0].name, 'Newbie User');
  assert.equal(res.body.pending[0].id, 'u-pending');

  assert.equal(res.body.allowed.length, 2);
  const friendEntry = res.body.allowed.find(u => u.email === 'friend@x.com');
  const preEntry = res.body.allowed.find(u => u.email === 'preapproved@x.com');
  assert.equal(friendEntry.usedToday, 7);
  assert.equal(friendEntry.name, 'Friend User');
  assert.equal(preEntry.usedToday, 0);
  assert.equal(preEntry.id, null);

  const allEmails = [...res.body.pending, ...res.body.allowed].map(u => u.email);
  assert.ok(!allEmails.includes('owner@x.com'));
});

test('admin POST normalizes email to lowercase and inserts into calsnap_allowed', async () => {
  const res = await call('POST', owner, { email: '  NewBie@X.com  ' });
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.email, 'newbie@x.com');
  assert.ok(allowedRows.some(r => r.email === 'newbie@x.com'));
});

test('admin POST rejects missing or malformed email with 400', async () => {
  assert.equal((await call('POST', owner, {})).code, 400);
  assert.equal((await call('POST', owner, { email: 'not-an-email' })).code, 400);
  assert.equal((await call('POST', owner, { email: 'a@b' })).code, 400);
  assert.equal((await call('POST', owner, { email: 'bad space@x.com' })).code, 400);
  assert.equal(calls.filter(c => c.method === 'POST').length, 0);
});

test('admin DELETE removes email from calsnap_allowed', async () => {
  const res = await call('DELETE', owner, { email: 'FRIEND@x.com' });
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.email, 'friend@x.com');
  assert.ok(!allowedRows.some(r => r.email === 'friend@x.com'));
});

test('admin DELETE refuses to remove owner email with 400', async () => {
  const res = await call('DELETE', owner, { email: 'owner@x.com' });
  assert.equal(res.code, 400);
  assert.equal(calls.filter(c => c.method === 'DELETE').length, 0);
});

test('admin returns 502 if Supabase Auth Admin API fails', async () => {
  failNext = '/auth/v1/admin/users';
  const res = await call('GET', owner);
  assert.equal(res.code, 502);
});

test('admin returns 405 for unsupported HTTP methods', async () => {
  assert.equal((await call('PUT', owner, {})).code, 405);
});

test('admin PATCH rejects unauthenticated and non-owner requests', async () => {
  assert.equal((await call('PATCH', {}, { email: 'friend@x.com', pin: '1234' })).code, 401);
  assert.equal((await call('PATCH', friend, { email: 'friend@x.com', pin: '1234' })).code, 403);
  assert.equal(deletedBackupIds.length, 0);
});

test('admin PATCH validates email, owner guard, env PIN, numeric format, PIN match, and user existence', async () => {
  assert.equal((await call('PATCH', owner, { email: 'bad', pin: '1234' })).code, 400);
  assert.equal((await call('PATCH', owner, { email: 'owner@x.com', pin: '1234' })).code, 400);
  assert.equal((await call('PATCH', owner, { email: 'friend@x.com', pin: '' })).code, 400);
  assert.equal((await call('PATCH', owner, { email: 'friend@x.com', pin: 'abcd' })).code, 400);
  assert.equal((await call('PATCH', owner, { email: 'friend@x.com', pin: '9999' })).code, 403);
  assert.equal((await call('PATCH', owner, { email: 'preapproved@x.com', pin: '1234' })).code, 404);
  delete process.env.ADMIN_RESET_PIN;
  assert.equal((await call('PATCH', owner, { email: 'friend@x.com', pin: '1234' })).code, 500);
  assert.equal(deletedBackupIds.length, 0);
});

test('admin PATCH deletes only user backup and inbox rows while keeping calsnap_allowed', async () => {
  const res = await call('PATCH', ownerGoogle, { email: 'FRIEND@x.com', pin: '1234' });
  assert.equal(res.code, 200);
  assert.deepEqual(res.body, { ok: true, email: 'friend@x.com', userId: 'u-allowed' });
  assert.deepEqual(deletedBackupIds.sort(), ['inbox:u-allowed', 'u:u-allowed']);
  assert.ok(allowedRows.some(r => r.email === 'friend@x.com'));
});
