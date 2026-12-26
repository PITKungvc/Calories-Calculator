# CalSnap: หน้าแอดมินจัดการผู้ใช้ในแอป + เก็บกวาดสิทธิ์ Supabase

## ทำไม
เมื่อเริ่มมีคนอื่นล็อกอินเข้ามาด้วย Google เจ้าของแอปยังไม่รู้ว่ามีใครเข้ามาขอใช้งานจนกว่าจะเข้าไปดูใน Supabase เอง และต้องรัน SQL เพื่ออนุมัติ/ถอดสิทธิ์ พร้อมเก็บกวาดสิทธิ์ย่อยบนตาราง Supabase ที่ไม่ได้ใช้งาน

## เป้าหมาย
- เจ้าของเห็นแจ้งเตือนในแอป (badge บนปุ่มโปรไฟล์ & ตั้งค่า) เมื่อมีอีเมลที่ล็อกอินเข้ามาแต่ยังไม่ได้รับอนุญาต
- เจ้าของดูรายชื่อ **รออนุมัติ**, **อนุญาตแล้ว** พร้อมยอดใช้ AI วันนี้ (เทียบกับ `DAILY_AI_LIMIT`) และกดอนุมัติ / ถอดสิทธิ์ / เพิ่มอีเมลล่วงหน้าได้จากหน้าตั้งค่าในแอป
- ผู้ใช้ที่ไม่ใช่เจ้าของไม่สามารถเห็นหน้าแอดมิน และถูกบล็อก `403` หากเรียก `/api/admin`
- เพิกถอนสิทธิ์ย่อย (`TRUNCATE`, `REFERENCES`, `TRIGGER` ฯลฯ) ของ `public`, `anon`, `authenticated` บนตาราง `public.calsnap_*`

## ไม่ทำรอบนี้
แจ้งเตือนออกนอกแอป (Telegram / LINE / Webhook), เปิด iOS Shortcuts ให้ผู้ใช้อื่น, ลบข้อมูล backup ของผู้ใช้อื่นจากหน้าแอดมิน

## ทางเลือกที่พิจารณา
- **A. รวมไว้ใน `api/admin.js` ตัวเดียว + อ่านรายชื่อจาก Supabase Auth Admin API (เลือก):** ใช้โควตา Serverless Function บน Vercel Hobby เพิ่มเพียง 1 ตัว (เป็น 9/12) และไม่ต้องสร้างตาราง pending แยกเพิ่ม เพราะ `auth.users` เก็บผู้ใช้ที่ล็อกอิน Google ไว้อยู่แล้ว
- **B. แยกหลาย endpoint (`/api/admin/users`, `/api/admin/allow`, ...) และสร้างตาราง pending:** กินโควตา Vercel functions และเพิ่มความซ้ำซ้อนโดยไม่จำเป็น

## ออกแบบ
- **API (`api/admin.js`):**
  - ตรวจสิทธิ์ด้วย `identify(req, res)` และอนุญาตเฉพาะ `who.isOwner === true` (คนอื่นคืน `403`)
  - ใช้ `storeConfig().headers` เรียก Supabase Auth Admin API (`GET /auth/v1/admin/users?page=1&per_page=200`), `calsnap_allowed`, และ `calsnap_usage?day=eq.<bangkokToday>`
  - `GET /api/admin` → `{ dailyLimit, today, pending: [{ id, email, name, createdAt, lastSignInAt }], allowed: [{ email, id, name, lastSignInAt, usedToday }] }` (ไม่รวม `OWNER_EMAIL` ใน pending/allowed)
  - `POST /api/admin` `{ email }` → ตรวจรูปแบบอีเมลพื้นฐาน, แปลงตัวพิมพ์เล็ก, upsert ลง `calsnap_allowed` (`on_conflict=email`)
  - `DELETE /api/admin` `{ email }` (หรือ query `?email=...`) → ลบอีเมลออกจาก `calsnap_allowed` (กันการลบ `OWNER_EMAIL`)
- **UI (`index.html`):**
  - จุดแจ้งเตือนสีแดง + ตัวเลข (`id="adminPendingBadge"`) บนปุ่มเฟือง `โปรไฟล์ & ตั้งค่า` มุมบนขวา แสดงเมื่อ `isOwner` และ `pending.length > 0`
  - การ์ด **จัดการผู้ใช้ (Admin)** (`id="adminUsersCard"`) ใต้การ์ดบัญชีในแท็บโปรไฟล์ & ตั้งค่า ซ่อนจาก non-owner; แสดงรายชื่อรออนุมัติ + ปุ่มอนุมัติ, รายชื่ออนุญาตแล้ว + ยอดใช้ AI วันนี้ + ปุ่มถอดสิทธิ์, ฟอร์มเพิ่มอีเมลล่วงหน้า และปุ่มรีเฟรช; ใช้ DOM node (`textContent`) ไม่ใช้ `innerHTML` กับชื่อ/อีเมลผู้ใช้
- **Supabase Hardening (`supabase/auth.sql` + DB จริง):**
  - `revoke all on public.calsnap_allowed, public.calsnap_usage, public.calsnap_backup from public, anon, authenticated;`

## ทดสอบ
- Unit tests (`tests/admin.test.mjs`): ไม่มีสิทธิ์ (401), non-owner (403), GET แยก pending/allowed ถูกต้องพร้อมยอด AI วันนี้และไม่รวม owner, POST เพิ่มอีเมล (lowercase + 400 เมื่ออีเมลผิดรูปแบบ), DELETE ลบอีเมล + กันลบ owner (400), และ Supabase error คืน 502
- รันชุดเทสต์ทั้งหมด (`node --test tests/*.test.mjs`) ให้ผ่านครบ
- ตรวจสอบสิทธิ์ตารางบน Supabase จริงหลังรัน SQL และยืนยัน Vercel deployment `READY`
