# Google Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ล็อกอินด้วย Google และแยกข้อมูลรายคน สำหรับผู้ใช้ที่ได้รับอนุญาตจำนวนน้อย

**Architecture:** Supabase Auth ออก access token ฝั่งแอป; serverless ตรวจ token กับ Supabase แล้วเลือกแถวข้อมูลตามผู้ใช้ ใช้ service role เขียนฐานข้อมูลเหมือนเดิม เจ้าของใช้แถว `main`/`inbox` เดิม

**Tech Stack:** `index.html` ไฟล์เดียว, Vercel serverless (ESM), Supabase Auth + REST, `@supabase/supabase-js@2.120.0` (CDN UMD), `node:test`

**Spec:** `docs/superpowers/specs/2026-12-08-google-login-design.md`

## Global Constraints
- ห้ามมี secret key / client secret ในแอป ใน repo หรือในแชท (publishable key ใส่ในแอปได้)
- ห้ามเพิ่ม build step หรือ dependency ฝั่งเซิร์ฟเวอร์
- เจ้าของใช้แถว `main` / `inbox`; คนอื่น `u:<user id>` / `inbox:<user id>`
- โควตา `analyze` + `chat` รวม 30 ครั้ง/คน/วัน ตามวันเวลาไทย ปรับด้วย `DAILY_AI_LIMIT`; เจ้าของไม่จำกัด
- `x-calsnap-token` ที่ตรง `ACCESS_TOKEN` = เจ้าของ; ไม่มีหลักฐานตัวตน = 401 เสมอ
- ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย
- ห้าม merge เข้า `main` จนกว่าเจ้าของสั่ง; ทดสอบห้ามเขียนข้อมูลจริงบน cloud

## Review Focus
1. คำตอบจาก Supabase (`/auth/v1/user`) ต้องไม่ถูก service worker แคช (Task 1)
2. URL ขากลับจาก login (`/?code=...`) ต้องไม่ถูกแคช (Task 1)
3. access token หมดอายุหลังเปิดแอปค้าง: คำขอถัดไปต้องใช้ token ที่ต่ออายุแล้ว (Task 4)
4. เจ้าของล็อกอินครั้งแรกบนเครื่องที่มีข้อมูลเดิมแบบไม่มีป้าย: ข้อมูลต้องอยู่ครบ (Task 4)
5. Supabase ล่ม/ถูกพัก: ตอบ 502 ไม่ใช่ปล่อยผ่าน และไม่ล้างข้อมูลในเครื่อง (Task 2, 4)

## File Structure
- `auth-test.html` (ชั่วคราว): หน้าทดลอง login ลบใน Task 5
- `api/_auth.js` (ใหม่): ระบุตัวตนและโควตา
- `api/_guard.js`: เหลือ `clientIp`, `isRateLimited`
- `api/{sync,summary,quicklog,analyze,chat,products,widget}.js`: ใช้ `_auth.js`
- `supabase/auth.sql` (ใหม่)
- `index.html`: หน้า login, session, แยกเจ้าของข้อมูล
- `tests/auth.test.mjs`, `tests/endpoints.test.mjs` (ใหม่)
- `docs/google-login-setup.md` (ใหม่): ขั้นตอนที่เจ้าของทำเอง

---

### Task 1: ด่าน iPhone (หน้าทดลอง login)

**Files:** Create `auth-test.html`, `docs/google-login-setup.md`; Modify `sw.js`

**Interfaces — Produces:** ค่า `SUPABASE_URL = 'https://fhbyqjqzktbtsirbksax.supabase.co'`, `SUPABASE_PUBLISHABLE_KEY` (เจ้าของให้จากหน้า API Keys) ใช้ต่อใน Task 4

- [ ] **Step 1:** `docs/google-login-setup.md`: Google Cloud (consent screen External, OAuth client ชนิด Web, redirect URI `https://fhbyqjqzktbtsirbksax.supabase.co/auth/v1/callback`), Supabase (เปิด Google provider; Site URL `https://kalguroo-ai.vercel.app`; Redirect URLs `https://kalguroo-ai.vercel.app/**`)
- [ ] **Step 2:** `sw.js`: ข้ามแคช (return ก่อน `respondWith`) เมื่อ `url.hostname.endsWith('.supabase.co')` หรือ `url.searchParams.has('code')`; เปลี่ยน `CACHE_NAME` เป็น `calsnap-v4`
- [ ] **Step 3:** `auth-test.html`: ปุ่มเรียก `signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/auth-test.html' } })`; แสดงอีเมลจาก `getSession()`; ปุ่ม `signOut()`; แสดงว่าเปิดแบบ standalone หรือไม่ (`navigator.standalone`); ใส่ meta `apple-mobile-web-app-capable` (ไม่ต้องมี manifest)
- [ ] **Step 4:** เจ้าของทำ setup ตาม Step 1 และส่ง publishable key
- [ ] **Step 5:** Commit; ขออนุญาตเจ้าของ merge เฉพาะ `auth-test.html` + `sw.js` เข้า `main` เพื่อ deploy
- [ ] **Step 6 (GATE):** เจ้าของ Add to Home Screen หน้า `/auth-test.html` บน iPhone, login, ปัดทิ้ง, เปิดใหม่
  ผ่าน = เห็นอีเมลในหน้า standalone ทั้งหลัง login และหลังเปิดใหม่
  **ไม่ผ่าน = หยุด** รายงานอาการ แล้วคุยกันเรื่องทางสำรอง (`signInWithIdToken`) ก่อนทำ Task ถัดไป

### Task 2: ตัวตนและโควตาฝั่งเซิร์ฟเวอร์

**Files:** Create `api/_auth.js`, `supabase/auth.sql`, `tests/auth.test.mjs`

**Interfaces — Produces:**
- `identify(req, res): Promise<Identity|null>` (ถ้า `null` ได้ตอบ 401/403/502 ไปแล้ว)
- `Identity = { rowId: string, inboxId: string, isOwner: boolean, userKey: string, email: string|null }` (`userKey` = `'owner'` หรือ user id)
- `consumeQuota(identity, res): Promise<boolean>` (`false` = ตอบ 429 ไปแล้ว)
- SQL: `calsnap_allowed(email text primary key)`, `calsnap_usage(user_key text, day date, count int, primary key (user_key, day))`, `calsnap_use(p_user text, p_day date) returns int`

- [ ] **Step 1: Test** `tests/auth.test.mjs` (stub `globalThis.fetch`, mock `res.status().json()`):
  - `no credentials -> 401` (แม้ไม่ตั้ง `ACCESS_TOKEN`)
  - `valid access token -> { rowId:'main', inboxId:'inbox', isOwner:true, userKey:'owner' }`
  - `wrong access token -> 401`
  - `google user on allowlist -> rowId 'u:abc', inboxId 'inbox:abc', isOwner false`
  - `owner email (ต่างตัวพิมพ์) -> rowId 'main'`
  - `email not on allowlist -> 403`
  - `unverified/invalid bearer -> 401`
  - `supabase fetch throws -> 502`
  - `quota: calsnap_use คืน 31, limit 30 -> false + 429`; `คืน 30 -> true`; `owner -> true โดยไม่เรียก fetch`; `rpc ล้ม -> false + 502`
- [ ] **Step 2:** `node --test tests/` → FAIL (ไม่พบ module)
- [ ] **Step 3:** เขียน `api/_auth.js`: ตรวจ bearer ด้วย `GET {SUPABASE_URL}/auth/v1/user` (headers `apikey`: service key, `Authorization`: bearer ของผู้ใช้); allowlist ผ่าน REST `calsnap_allowed?email=eq.<lowercase>`; โควตาผ่าน `POST rest/v1/rpc/calsnap_use` ด้วยวันจาก `bangkokNow().date`; header แบบ `sb_` ตามกฎใน `storeConfig`
- [ ] **Step 4:** `supabase/auth.sql`: สองตาราง เปิด RLS ไม่มี policy, grant ให้ `service_role`; `calsnap_use` ใช้ `insert ... on conflict (user_key, day) do update set count = calsnap_usage.count + 1 returning count`; revoke execute จาก `public, anon, authenticated`
- [ ] **Step 5:** `node --test tests/` → PASS; Commit

### Task 3: ใช้ตัวตนในทุก endpoint

**Files:** Modify `api/{sync,summary,quicklog,analyze,chat,products,widget}.js`, `api/_guard.js`; Create `tests/endpoints.test.mjs`

**Interfaces — Consumes:** `identify`, `consumeQuota` จาก Task 2

- [ ] **Step 1: Test:**
  - `sync GET ของ user A อ่านเฉพาะ u:A และ inbox:A`
  - `sync POST ของ user A เขียน u:A แม้ body ใส่ id อื่น`
  - `summary/quicklog/widget ของคนที่ไม่ใช่เจ้าของ -> 403`
  - `widget ไม่มีตัวตน -> 401` ทั้ง GET และ POST
  - `analyze/chat เกินโควตา -> 429 และไม่เรียก Gemini`
  - `chat ที่ส่ง apiKey ของตัวเอง ยังต้องมีตัวตน แต่ไม่นับโควตา`
  - `quicklog ส่ง x-calsnap-token ต่อไป analyze ได้เหมือนเดิม`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** แทน `denyAccess` ด้วย `identify` แล้วลบ `denyAccess`; CORS ที่มีอยู่เพิ่ม header `Authorization`; ตรวจว่า input ไม่ผ่าน (400) ไม่กินโควตา
- [ ] **Step 4:** `widget`: สคริปต์ Scriptable ที่แอปสร้าง (`index.html` ใกล้ `const API_URL = "${origin}/api/widget`) ต้องแนบ `x-calsnap-token`; เจ้าของต้องคัดลอกสคริปต์ใหม่หนึ่งครั้ง
- [ ] **Step 5:** `node --test tests/` → PASS; Commit

### Task 4: ฝั่งแอป

**Files:** Modify `index.html`

**Interfaces — Consumes:** ค่า Supabase จาก Task 1; 401/403/429 จาก Task 2–3
**Produces:** `initAuth(): Promise<void>`, `signInWithGoogle()`, `signOutAndWipe(): Promise<void>`, `currentUser(): {id,email}|null`; key `calsnap_data_owner` (`'owner'` หรือ user id), `GET /api/sync` คืน `isOwner` เพิ่ม (แก้ `api/sync.js` + test หนึ่งข้อ)

- [ ] **Step 1:** หน้า login `#loginScreen` เต็มจอ: ปุ่ม "เข้าสู่ระบบด้วย Google" + ลิงก์ "ใช้ Access Token"; ซ่อนเมื่อมี session หรือ `config.accessToken`
- [ ] **Step 2:** `apiFetch` เป็น async: ขอ `getSession()` ทุกครั้ง (ได้ token ที่ต่ออายุแล้ว) แนบ `Authorization`; `syncEnabled()` จริงเมื่อมี session หรือ token
- [ ] **Step 3:** ป้ายเจ้าของข้อมูล ตรวจ **ก่อน** `pullSync`/`pushSync` ทุกครั้งหลังรู้ `isOwner`:
  ป้ายว่าง + เจ้าของ = ติดป้าย เก็บข้อมูล; ป้ายว่าง + คนอื่น = ล้าง; ป้ายไม่ตรง = ล้าง
  "ล้าง" = ลบ `BACKUP_KEYS`, `SYNC_TS_KEY`, `SYNC_DIRTY_KEY` และ `config.accessToken` แล้ว reload; ถ้าติดต่อเซิร์ฟเวอร์ไม่ได้ ห้ามล้างและห้าม sync
- [ ] **Step 4:** หน้าตั้งค่า: อีเมล + "ออกจากระบบ" (`pushSync()` สำเร็จจึงล้าง; ไม่สำเร็จให้ `confirm` ว่าข้อมูลที่ยังไม่ขึ้น cloud จะหาย); ซ่อนส่วน Shortcuts/Widget เมื่อ `!isOwner`; 403 แสดง "อีเมลนี้ยังไม่ได้รับอนุญาต"
- [ ] **Step 5:** ทดสอบใน Browser pane (`calsnap-static`) โดย stub `window.supabase` และ `fetch`:
  เจ้าของ+ข้อมูลไม่มีป้าย → มื้อยังครบ; คนอื่น+ข้อมูลไม่มีป้าย → ว่าง และไม่มี POST sync ที่มีข้อมูลเดิม; สลับ A→B ไม่ปน; sync ล้ม → ข้อมูลอยู่; ออกจากระบบออฟไลน์ → มี confirm
- [ ] **Step 6:** `node --test tests/` + `node --check` สคริปต์ในหน้า → PASS; Commit

### Task 5: ขึ้นจริง

**Files:** Delete `auth-test.html`; Modify `docs/google-login-setup.md`

- [ ] **Step 1:** เติมคู่มือ: รัน `supabase/auth.sql`, `insert into calsnap_allowed values ('<email>')`, Vercel env `OWNER_EMAIL` (Production + Preview), บอกคนที่ชวนว่าเจ้าของเข้าถึงข้อมูลใน Supabase ได้
- [ ] **Step 2:** เจ้าของทำตาม Step 1, เปลี่ยน `GEMINI_API_KEY` ที่หลุดแล้ว และกดสำรองข้อมูลในแอปก่อน merge
- [ ] **Step 3:** Commit, ขอเจ้าของสั่ง merge, รอ deploy, `curl` `/api/sync` ไม่มี header → 401
- [ ] **Step 4:** เจ้าของล็อกอินบน iPhone เห็นมื้อเดิมครบ; ลองอีเมลนอกรายชื่อ → ถูกปฏิเสธ
