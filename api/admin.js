// API สำหรับเจ้าของแอปจัดการผู้ใช้ที่ได้รับอนุญาต ดูรายชื่อรออนุมัติ และดูยอดใช้ AI วันนี้
// GET    /api/admin -> { dailyLimit, today, pending, allowed }
// POST   /api/admin { email } -> เพิ่มอีเมลเข้า calsnap_allowed
// DELETE /api/admin { email } -> ถอดอีเมลออกจาก calsnap_allowed
// PATCH  /api/admin { email, pin } -> รีเซตข้อมูล calsnap_backup (u:<id>, inbox:<id>) โดยคงสิทธิ์ calsnap_allowed
import { timingSafeEqual } from 'node:crypto';
import { identify } from './_auth.js';
import { storeConfig, bangkokNow } from './_store.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function pinsMatch(input, expected) {
  const a = Buffer.from(String(input || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  if (!a.length || !b.length || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function userDisplayName(u) {
  const meta = (u && u.user_metadata) || {};
  return String(meta.full_name || meta.name || '').trim();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const who = await identify(req, res);
  if (!who) return;
  if (!who.isOwner) return res.status(403).json({ error: 'ใช้ได้เฉพาะเจ้าของแอป' });

  const cfg = storeConfig();
  if (!cfg) return res.status(500).json({ error: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY is not configured' });

  const baseUrl = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const ownerEmail = String(process.env.OWNER_EMAIL || '').trim().toLowerCase();

  try {
    if (req.method === 'GET') {
      const today = bangkokNow().date;
      const dailyLimit = Number(process.env.DAILY_AI_LIMIT) || 30;

      const [usersRes, allowedRes, usageRes] = await Promise.all([
        fetch(`${baseUrl}/auth/v1/admin/users?page=1&per_page=200`, { headers: cfg.headers }),
        fetch(`${baseUrl}/rest/v1/calsnap_allowed?select=email&order=email.asc`, { headers: cfg.headers }),
        fetch(`${baseUrl}/rest/v1/calsnap_usage?day=eq.${encodeURIComponent(today)}&select=user_key,count`, { headers: cfg.headers })
      ]);

      if (!usersRes.ok || !allowedRes.ok || !usageRes.ok) {
        return res.status(502).json({ error: 'โหลดข้อมูลผู้ใช้จาก Supabase ไม่สำเร็จ' });
      }

      const [usersPayload, allowedRows, usageRows] = await Promise.all([
        usersRes.json(),
        allowedRes.json(),
        usageRes.json()
      ]);

      const authUsers = Array.isArray(usersPayload?.users) ? usersPayload.users : [];
      const allowedSet = new Set(
        (Array.isArray(allowedRows) ? allowedRows : [])
          .map(r => String(r.email || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const usageByUser = new Map(
        (Array.isArray(usageRows) ? usageRows : []).map(r => [r.user_key, Number(r.count) || 0])
      );
      const authByEmail = new Map();
      for (const u of authUsers) {
        const email = String(u.email || '').trim().toLowerCase();
        if (email) authByEmail.set(email, u);
      }

      const pending = authUsers
        .map(u => ({
          id: u.id || null,
          email: String(u.email || '').trim().toLowerCase(),
          name: userDisplayName(u),
          createdAt: u.created_at || null,
          lastSignInAt: u.last_sign_in_at || null
        }))
        .filter(u => u.email && u.email !== ownerEmail && !allowedSet.has(u.email))
        .sort((a, b) => String(b.lastSignInAt || b.createdAt || '').localeCompare(String(a.lastSignInAt || a.createdAt || '')));

      const allowed = [...allowedSet]
        .filter(email => email !== ownerEmail)
        .sort()
        .map(email => {
          const u = authByEmail.get(email);
          return {
            email,
            id: u?.id || null,
            name: userDisplayName(u),
            lastSignInAt: u?.last_sign_in_at || null,
            usedToday: u?.id ? (usageByUser.get(u.id) || 0) : 0
          };
        });

      return res.status(200).json({ dailyLimit, today, pending, allowed });
    }

    if (req.method === 'POST') {
      const email = normalizeEmail(req.body?.email);
      if (!email) return res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง' });

      const r = await fetch(`${baseUrl}/rest/v1/calsnap_allowed?on_conflict=email`, {
        method: 'POST',
        headers: { ...cfg.headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ email })
      });
      if (!r.ok) return res.status(502).json({ error: 'เพิ่มอีเมลไม่สำเร็จ' });
      return res.status(200).json({ ok: true, email });
    }

    if (req.method === 'DELETE') {
      const email = normalizeEmail(req.body?.email ?? req.query?.email);
      if (!email) return res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง' });
      if (ownerEmail && email === ownerEmail) {
        return res.status(400).json({ error: 'ไม่สามารถถอดสิทธิ์เจ้าของแอปได้' });
      }

      const r = await fetch(`${baseUrl}/rest/v1/calsnap_allowed?email=eq.${encodeURIComponent(email)}`, {
        method: 'DELETE',
        headers: cfg.headers
      });
      if (!r.ok) return res.status(502).json({ error: 'ถอดสิทธิ์อีเมลไม่สำเร็จ' });
      return res.status(200).json({ ok: true, email });
    }

    if (req.method === 'PATCH') {
      const email = normalizeEmail(req.body?.email);
      if (!email) return res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง' });
      if (ownerEmail && email === ownerEmail) {
        return res.status(400).json({ error: 'ไม่สามารถรีเซตข้อมูลเจ้าของแอปได้' });
      }

      const expectedPin = String(process.env.ADMIN_RESET_PIN || '').trim();
      if (!expectedPin) {
        return res.status(500).json({ error: 'ยังไม่ได้ตั้งค่ารหัส PIN บนเซิร์ฟเวอร์' });
      }

      const pin = String(req.body?.pin ?? '').trim();
      if (!/^\d{4,8}$/.test(pin)) {
        return res.status(400).json({ error: 'กรุณากรอก PIN เป็นตัวเลข 4–8 หลัก' });
      }
      if (!pinsMatch(pin, expectedPin)) {
        return res.status(403).json({ error: 'รหัส PIN ไม่ถูกต้อง' });
      }

      const uRes = await fetch(`${baseUrl}/auth/v1/admin/users?page=1&per_page=200`, { headers: cfg.headers });
      if (!uRes.ok) return res.status(502).json({ error: 'โหลดข้อมูลผู้ใช้จาก Supabase ไม่สำเร็จ' });
      const uPayload = await uRes.json();
      const targetUser = (Array.isArray(uPayload?.users) ? uPayload.users : [])
        .find(u => String(u.email || '').trim().toLowerCase() === email);
      if (!targetUser?.id) {
        return res.status(404).json({ error: 'ไม่พบบัญชีผู้ใช้นี้ในระบบ (อาจยังไม่เคยล็อกอิน)' });
      }

      const mainId = `u:${targetUser.id}`;
      const inboxId = `inbox:${targetUser.id}`;
      const [delMain, delInbox] = await Promise.all([
        fetch(`${baseUrl}/rest/v1/calsnap_backup?id=eq.${encodeURIComponent(mainId)}`, { method: 'DELETE', headers: cfg.headers }),
        fetch(`${baseUrl}/rest/v1/calsnap_backup?id=eq.${encodeURIComponent(inboxId)}`, { method: 'DELETE', headers: cfg.headers })
      ]);
      if (!delMain.ok || !delInbox.ok) {
        return res.status(502).json({ error: 'รีเซตข้อมูลผู้ใช้ไม่สำเร็จ' });
      }
      return res.status(200).json({ ok: true, email, userId: targetUser.id });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Supabase error' });
  }
}
