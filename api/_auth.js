// ระบุตัวตนผู้เรียก API และนับโควตา AI
// เจ้าของ: header x-calsnap-token ตรง ACCESS_TOKEN หรือล็อกอิน Google ด้วยอีเมล OWNER_EMAIL
// คนอื่น: ล็อกอิน Google และอีเมลอยู่ในตาราง calsnap_allowed
import { storeConfig, bangkokNow } from './_store.js';

const OWNER = { rowId: 'main', inboxId: 'inbox', isOwner: true, userKey: 'owner' };

const base = () => String(process.env.SUPABASE_URL || '').replace(/\/$/, '');

function deny(res, code, error) {
  res.status(code).json({ error });
  return null;
}

export async function identify(req, res) {
  const token = req.headers['x-calsnap-token'];
  if (process.env.ACCESS_TOKEN && token === process.env.ACCESS_TOKEN) return { ...OWNER, email: null };

  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return deny(res, 401, 'กรุณาเข้าสู่ระบบ');

  const cfg = storeConfig();
  if (!cfg) return deny(res, 500, 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY is not configured');

  try {
    const ur = await fetch(`${base()}/auth/v1/user`, {
      headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: auth }
    });
    if (ur.status === 401 || ur.status === 403) return deny(res, 401, 'การเข้าสู่ระบบหมดอายุ กรุณาเข้าใหม่');
    if (!ur.ok) return deny(res, 502, 'ตรวจสอบการเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง');
    const user = await ur.json();
    const email = String(user.email || '').toLowerCase();
    if (!user.id || !email) return deny(res, 401, 'กรุณาเข้าสู่ระบบ');

    if (email === String(process.env.OWNER_EMAIL || '').trim().toLowerCase()) return { ...OWNER, email };

    const ar = await fetch(`${base()}/rest/v1/calsnap_allowed?email=eq.${encodeURIComponent(email)}&select=email`, { headers: cfg.headers });
    if (!ar.ok) return deny(res, 502, 'ตรวจสอบสิทธิ์ไม่ได้ ลองใหม่อีกครั้ง');
    if (!(await ar.json()).length) return deny(res, 403, 'อีเมลนี้ยังไม่ได้รับอนุญาต');

    return { rowId: `u:${user.id}`, inboxId: `inbox:${user.id}`, isOwner: false, userKey: user.id, email };
  } catch (e) {
    return deny(res, 502, 'ตรวจสอบการเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง');
  }
}

// นับ 1 ครั้งแล้วบอกว่ายังอยู่ในโควตาไหม (เจ้าของไม่จำกัด)
export async function consumeQuota(identity, res) {
  if (identity.isOwner) return true;
  const limit = Number(process.env.DAILY_AI_LIMIT) || 30;
  try {
    const cfg = storeConfig();
    const r = await fetch(`${base()}/rest/v1/rpc/calsnap_use`, {
      method: 'POST',
      headers: cfg.headers,
      body: JSON.stringify({ p_user: identity.userKey, p_day: bangkokNow().date })
    });
    if (!r.ok) throw new Error('rpc failed');
    if (Number(await r.json()) <= limit) return true;
    res.status(429).json({ error: `ใช้ AI ครบ ${limit} ครั้งของวันนี้แล้ว พรุ่งนี้ใช้ได้ใหม่` });
  } catch (e) {
    res.status(502).json({ error: 'ตรวจโควตาไม่ได้ ลองใหม่อีกครั้ง' });
  }
  return false;
}
