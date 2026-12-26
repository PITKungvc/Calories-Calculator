# Admin Panel & Supabase Hardening Implementation Plan

> **For agentic workers:** Follow TDD (`test-driven-development`) and verify all tests + live DB privileges + Vercel deploy (`verification-before-completion`).

**Goal:** Add an owner-only in-app Admin panel with pending-login badge (`api/admin.js` + `index.html`) and revoke unused Supabase table privileges (`supabase/auth.sql` + live DB).

**Architecture:** Consolidate all owner admin actions into a single serverless endpoint `api/admin.js` (keeping Vercel Hobby usage at 9/12 functions), using `identify()` + `who.isOwner` and `storeConfig().headers` against Supabase Auth Admin API + PostgREST. Render the owner-only card and header badge in `index.html` using safe DOM APIs (`textContent` / element builders, semantic `<form>` with native `type="email"` validation, `aria-live` status feedback).

**Tech Stack:** Vanilla ESM Node.js (Vercel Functions), Supabase REST & Auth Admin API, Vanilla HTML/Tailwind/JS (`index.html`), Node built-in `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-26-admin-and-db-hardening-design.md`

## Global Constraints
- Must keep total Vercel serverless functions <= 12 (this adds 1: `api/admin.js` -> 9/12).
- Never render user-supplied `name` or `email` via `innerHTML` (prevent XSS from malicious Google display names).
- Owner-only access enforced server-side via `identify()` + `who.isOwner === true`; non-owner receives `403`.
- All emails in `calsnap_allowed` normalized to lowercase (`trim().toLowerCase()`).

## Review Focus
- Non-owner or unauthenticated callers attempting `GET`/`POST`/`DELETE /api/admin` -> `401` / `403` without touching Supabase admin APIs.
- Malformed or empty email on `POST`/`DELETE /api/admin` -> `400`, never written to DB.
- Owner email passed to `DELETE /api/admin` -> `400`, cannot remove owner.
- Allowed email that hasn't signed in via Google yet -> still appears in `allowed` list with `usedToday: 0` and `id: null`.
- Supabase Admin API or PostgREST returns non-2xx -> `502` JSON error, never crashes or leaks keys.

---

### Task 1: Implement `api/admin.js` with TDD (`tests/admin.test.mjs`)
- **Files:** Create `tests/admin.test.mjs`, Create `api/admin.js`.
- **Steps:**
  - [ ] Write failing unit tests in `tests/admin.test.mjs` covering all Review Focus cases and happy paths (`GET`, `POST`, `DELETE`, `405`).
  - [ ] Run `node --test tests/admin.test.mjs` and confirm RED failure.
  - [ ] Implement `api/admin.js` using `identify` from `./_auth.js` and `storeConfig`, `bangkokNow` from `./_store.js`.
  - [ ] Run `node --test tests/*.test.mjs` and confirm all tests GREEN.

### Task 2: Owner-only Admin Card & Pending Badge in `index.html`
- **Files:** Modify `index.html` (header gear button ~L251, Profile tab below account card ~L1060, `renderAccount` / `pullSync` / admin helper functions).
- **Steps:**
  - [ ] Add relative wrapper + accessible pending badge (`#adminPendingBadge`) on the header gear button (`switchTab('profile')`).
  - [ ] Add `#adminUsersCard` (hidden by default; shown only for owner) with pending list, allowed list with today's AI usage, semantic `<form>` with `<input type="email" required autocomplete="off">` for pre-approving emails, refresh button, and `aria-live="polite"` status message.
  - [ ] Implement `loadAdminUsers()`, `adminAllowEmail(email)`, `adminRevokeEmail(email)`, `renderAdminUsers(data)` using safe DOM node construction (`document.createElement` + `textContent`). Trigger `loadAdminUsers()` automatically for owners after auth/sync resolves and on Profile tab open.
  - [ ] Run syntax check on inline script blocks in `index.html` and full test suite.

### Task 3: Harden Supabase Privileges (`supabase/auth.sql` + Live DB)
- **Files:** Modify `supabase/auth.sql`.
- **Steps:**
  - [ ] Add `revoke all on public.calsnap_allowed, public.calsnap_usage, public.calsnap_backup from public, anon, authenticated;` to `supabase/auth.sql`.
  - [ ] Execute the same `REVOKE ALL` statement on live Supabase project `fhbyqjqzktbtsirbksax`.
  - [ ] Verify `information_schema.role_table_grants` returns 0 rows for `anon`, `authenticated`, `public` on `calsnap_*`.

### Task 4: Verification, Commit, Push & Live Deployment Check
- **Steps:**
  - [ ] Run `node --test tests/*.test.mjs` and verify 0 failures.
  - [ ] Commit all changes cleanly and push to `origin main`.
  - [ ] Poll Vercel deployment until `READY` and smoke-test live `GET /api/admin` (unauthenticated -> `401`).
