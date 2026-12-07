// เรียกโดย Vercel Cron วันละครั้ง (ดู vercel.json) เพื่อให้ Supabase แพ็กฟรีมีการใช้งาน ไม่ถูกพัก
// ไม่ต้องใช้ token เพราะ cron ส่ง header เองไม่ได้ และ endpoint นี้ไม่ส่งข้อมูลใด ๆ กลับ มีแค่สถานะ
import { storeConfig, getRow } from './_store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false });

  const cfg = storeConfig();
  if (!cfg) return res.status(500).json({ ok: false });

  try {
    await getRow(cfg, 'main');
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('keepalive: Supabase unreachable:', err.message);
    return res.status(502).json({ ok: false });
  }
}
