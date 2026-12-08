# ตั้งค่า Google Login (ทำครั้งเดียว)

**ห้ามส่ง Client Secret หรือ secret key ในแชท / ใส่ใน repo**

## 1. Google Cloud — https://console.cloud.google.com
1. สร้างโปรเจกต์ใหม่ ชื่อ `CalSnap`
2. เมนู **Google Auth Platform** → **Get started**
   - App name: `CalSnap`, อีเมลติดต่อ: อีเมลของคุณ
   - Audience: **External**
3. **Audience** → **Publish app** (หรือคงโหมด Testing แล้วเพิ่มอีเมลทุกคนใน Test users)
4. **Clients** → **Create client** → ชนิด **Web application**
   - Authorized redirect URIs: `https://fhbyqjqzktbtsirbksax.supabase.co/auth/v1/callback`
5. คัดลอก **Client ID** และ **Client secret** เก็บไว้ใช้ข้อ 2

## 2. Supabase — https://supabase.com/dashboard/project/fhbyqjqzktbtsirbksax
1. **Authentication** → **Sign In / Providers** → **Google** → เปิด วาง Client ID + Client secret → Save
2. **Authentication** → **URL Configuration**
   - Site URL: `https://kalguroo-ai.vercel.app`
   - Redirect URLs: เพิ่ม `https://kalguroo-ai.vercel.app/**`
3. **Project Settings** → **API Keys** → คัดลอก **Publishable key** (ขึ้นต้น `sb_publishable_`)
   ตัวนี้เปิดเผยได้ ส่งในแชทได้ (ไม่ใช่ `sb_secret_`)

## 3. ก่อนเปิดใช้จริง
1. ในแอป กด **สำรอง JSON** เก็บไว้ก่อน
2. Supabase **SQL Editor**: รันทั้งไฟล์ `supabase/auth.sql`
3. Vercel → Settings → Environment Variables: เพิ่ม `OWNER_EMAIL` = อีเมล Google ของคุณ (Production + Preview)
4. เปลี่ยน `GEMINI_API_KEY` ถ้าค่าเดิมเคยถูกเปิดเผย

## เพิ่ม / ลบคน
```sql
insert into public.calsnap_allowed (email) values ('friend@gmail.com');  -- ตัวพิมพ์เล็ก
delete from public.calsnap_allowed where email = 'friend@gmail.com';
```
Google โหมด Testing ต้องเพิ่มอีเมลใน **Test users** ด้วย

บอกคนที่ชวนมาใช้ว่า เจ้าของแอปเปิดดูข้อมูลใน Supabase ได้
