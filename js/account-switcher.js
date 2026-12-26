// PanHoon Device Account Switcher (Approach A: device-local account list + Google Account Picker)
(function (root) {
  'use strict';

  const DEVICE_ACCOUNTS_KEY = 'panhoon_device_accounts';
  const MAX_ACCOUNTS = 10;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function normalizeEmail(raw) {
    const email = String(raw || '').trim().toLowerCase();
    return email && email.length <= 254 && EMAIL_RE.test(email) ? email : '';
  }

  function readDeviceAccounts(storage) {
    if (!storage) return [];
    try {
      const raw = storage.getItem(DEVICE_ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(item => ({
          email: normalizeEmail(item?.email),
          name: String(item?.name || '').trim().slice(0, 120),
          lastUsedAt: Number(item?.lastUsedAt) || 0
        }))
        .filter(item => item.email)
        .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
        .slice(0, MAX_ACCOUNTS);
    } catch (e) {
      return [];
    }
  }

  function writeDeviceAccounts(storage, list) {
    if (!storage) return;
    try {
      storage.setItem(DEVICE_ACCOUNTS_KEY, JSON.stringify(list.slice(0, MAX_ACCOUNTS)));
    } catch (e) {}
  }

  function rememberDeviceAccount(storage, account, now = Date.now()) {
    const email = normalizeEmail(account?.email);
    if (!email || !storage) return readDeviceAccounts(storage);
    const list = readDeviceAccounts(storage);
    const existing = list.find(item => item.email === email);
    const incomingName = String(account?.name || '').trim().slice(0, 120);
    const updated = {
      email,
      name: incomingName || existing?.name || '',
      lastUsedAt: Number(now) || Date.now()
    };
    const next = [updated, ...list.filter(item => item.email !== email)]
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
      .slice(0, MAX_ACCOUNTS);
    writeDeviceAccounts(storage, next);
    return next;
  }

  function removeDeviceAccount(storage, rawEmail) {
    const email = normalizeEmail(rawEmail);
    if (!email || !storage) return readDeviceAccounts(storage);
    const next = readDeviceAccounts(storage).filter(item => item.email !== email);
    writeDeviceAccounts(storage, next);
    return next;
  }

  function buildSwitchOAuthOptions(origin, targetEmail = '') {
    const base = String(origin || '').replace(/\/$/, '');
    const email = normalizeEmail(targetEmail);
    const queryParams = { prompt: 'select_account' };
    if (email) queryParams.login_hint = email;
    return {
      redirectTo: `${base}/`,
      queryParams
    };
  }

  const api = {
    DEVICE_ACCOUNTS_KEY,
    readDeviceAccounts,
    rememberDeviceAccount,
    removeDeviceAccount,
    buildSwitchOAuthOptions
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonAccountSwitcher = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
