import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  DEVICE_ACCOUNTS_KEY,
  readDeviceAccounts,
  rememberDeviceAccount,
  removeDeviceAccount,
  buildSwitchOAuthOptions
} = require('../js/account-switcher.js');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('rememberDeviceAccount normalizes email, deduplicates, and sorts most recently used first', () => {
  const store = memoryStorage();
  rememberDeviceAccount(store, { email: 'A@Example.com', name: 'Alice' }, 1000);
  rememberDeviceAccount(store, { email: 'b@example.com', name: 'Bob' }, 2000);
  rememberDeviceAccount(store, { email: 'a@example.com', name: 'Alice Updated' }, 3000);

  const list = readDeviceAccounts(store);
  assert.equal(list.length, 2);
  assert.equal(list[0].email, 'a@example.com');
  assert.equal(list[0].name, 'Alice Updated');
  assert.equal(list[0].lastUsedAt, 3000);
  assert.equal(list[1].email, 'b@example.com');
});

test('rememberDeviceAccount keeps existing name if new update omits name and ignores invalid emails', () => {
  const store = memoryStorage();
  rememberDeviceAccount(store, { email: 'a@x.com', name: 'Alice' }, 1000);
  rememberDeviceAccount(store, { email: 'a@x.com', name: '' }, 2000);
  rememberDeviceAccount(store, { email: 'not-an-email' }, 3000);

  const list = readDeviceAccounts(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Alice');
});

test('rememberDeviceAccount caps stored accounts at 10', () => {
  const store = memoryStorage();
  for (let i = 0; i < 15; i++) {
    rememberDeviceAccount(store, { email: `u${i}@x.com`, name: `U${i}` }, 1000 + i);
  }
  const list = readDeviceAccounts(store);
  assert.equal(list.length, 10);
  assert.equal(list[0].email, 'u14@x.com');
  assert.equal(list[9].email, 'u5@x.com');
});

test('removeDeviceAccount deletes matching email case-insensitively', () => {
  const store = memoryStorage();
  rememberDeviceAccount(store, { email: 'a@x.com', name: 'A' }, 1000);
  rememberDeviceAccount(store, { email: 'b@x.com', name: 'B' }, 2000);
  removeDeviceAccount(store, 'A@X.COM');

  const list = readDeviceAccounts(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].email, 'b@x.com');
});

test('readDeviceAccounts recovers gracefully from corrupt storage JSON', () => {
  const store = memoryStorage();
  store.setItem(DEVICE_ACCOUNTS_KEY, '{corrupt');
  assert.deepEqual(readDeviceAccounts(store), []);
});

test('buildSwitchOAuthOptions sets select_account prompt and optional login_hint', () => {
  const general = buildSwitchOAuthOptions('https://kalguroo-ai.vercel.app');
  assert.equal(general.redirectTo, 'https://kalguroo-ai.vercel.app/');
  assert.deepEqual(general.queryParams, { prompt: 'select_account' });

  const targeted = buildSwitchOAuthOptions('https://kalguroo-ai.vercel.app', '  Friend@Gmail.com ');
  assert.equal(targeted.redirectTo, 'https://kalguroo-ai.vercel.app/');
  assert.deepEqual(targeted.queryParams, { prompt: 'select_account', login_hint: 'friend@gmail.com' });
});
