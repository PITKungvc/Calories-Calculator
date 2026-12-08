import test from 'node:test';
import assert from 'node:assert/strict';
import { identify, consumeQuota } from '../api/_auth.js';

export function mockRes() {
  return {
    code: 0, body: null,
    status(c) { this.code = c; return this; },
    json(o) { this.body = o; return this; }
  };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

let calls = [];
function stub({ user, allowed = [], used = 1, throws = false, rpcStatus = 200 } = {}) {
  calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), opts });
    if (throws) throw new Error('fetch failed');
    if (String(url).includes('/auth/v1/user')) return user ? json(user) : json({ msg: 'bad token' }, 401);
    if (String(url).includes('calsnap_allowed')) {
      const email = decodeURIComponent(String(url).match(/email=eq\.([^&]+)/)[1]);
      return json(allowed.includes(email) ? [{ email }] : []);
    }
    if (String(url).includes('rpc/calsnap_use')) return json(rpcStatus === 200 ? used : { message: 'x' }, rpcStatus);
    throw new Error('unexpected ' + url);
  };
}

test.beforeEach(() => {
  process.env.ACCESS_TOKEN = 'tok';
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
  process.env.OWNER_EMAIL = 'Owner@Example.com';
  delete process.env.DAILY_AI_LIMIT;
  stub();
});

const req = (headers = {}) => ({ headers });
const bearer = { authorization: 'Bearer jwt' };

test('no credentials -> 401, even without ACCESS_TOKEN', async () => {
  delete process.env.ACCESS_TOKEN;
  const res = mockRes();
  assert.equal(await identify(req(), res), null);
  assert.equal(res.code, 401);
});

test('valid access token -> owner', async () => {
  const id = await identify(req({ 'x-calsnap-token': 'tok' }), mockRes());
  assert.deepEqual(id, { rowId: 'main', inboxId: 'inbox', isOwner: true, userKey: 'owner', email: null });
});

test('wrong access token -> 401', async () => {
  const res = mockRes();
  assert.equal(await identify(req({ 'x-calsnap-token': 'nope' }), res), null);
  assert.equal(res.code, 401);
});

test('allowed google user gets own rows', async () => {
  stub({ user: { id: 'abc', email: 'Friend@x.com' }, allowed: ['friend@x.com'] });
  const id = await identify(req(bearer), mockRes());
  assert.equal(id.rowId, 'u:abc');
  assert.equal(id.inboxId, 'inbox:abc');
  assert.equal(id.isOwner, false);
  assert.equal(id.userKey, 'abc');
});

test('owner email (any case) maps to main without allowlist', async () => {
  stub({ user: { id: 'o1', email: 'owner@example.com' } });
  const id = await identify(req(bearer), mockRes());
  assert.equal(id.rowId, 'main');
  assert.equal(id.isOwner, true);
});

test('email not on allowlist -> 403', async () => {
  stub({ user: { id: 'z', email: 'stranger@x.com' } });
  const res = mockRes();
  assert.equal(await identify(req(bearer), res), null);
  assert.equal(res.code, 403);
});

test('invalid bearer -> 401', async () => {
  const res = mockRes();
  assert.equal(await identify(req(bearer), res), null);
  assert.equal(res.code, 401);
});

test('supabase down -> 502, never lets through', async () => {
  stub({ throws: true });
  const res = mockRes();
  assert.equal(await identify(req(bearer), res), null);
  assert.equal(res.code, 502);
});

test('quota: 30th use ok, 31st -> 429', async () => {
  const friend = { userKey: 'abc', isOwner: false };
  stub({ used: 30 });
  assert.equal(await consumeQuota(friend, mockRes()), true);
  stub({ used: 31 });
  const res = mockRes();
  assert.equal(await consumeQuota(friend, res), false);
  assert.equal(res.code, 429);
});

test('quota: owner never counted', async () => {
  stub();
  assert.equal(await consumeQuota({ userKey: 'owner', isOwner: true }, mockRes()), true);
  assert.equal(calls.length, 0);
});

test('quota: rpc failure -> 502', async () => {
  stub({ rpcStatus: 500 });
  const res = mockRes();
  assert.equal(await consumeQuota({ userKey: 'abc', isOwner: false }, res), false);
  assert.equal(res.code, 502);
});
