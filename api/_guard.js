// Best-effort rate limit สำหรับการใช้ GEMINI_API_KEY ของเซิร์ฟเวอร์
// หมายเหตุ: เก็บในหน่วยความจำของ instance เดียว (serverless) จึงกันได้เฉพาะการยิงรัว ๆ
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 20;
const hits = new Map();

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

// คืน true ถ้าเกินโควตา
export function isRateLimited(req) {
  const now = Date.now();
  const ip = clientIp(req);
  const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (!v.some(t => now - t < WINDOW_MS)) hits.delete(k);
    }
  }
  return recent.length > MAX_REQUESTS;
}

// เผื่อเวลาให้ตอบ JSON ได้ก่อน Vercel ตัดฟังก์ชันที่ 30 วินาที
export const GEMINI_BUDGET_MS = 26000;
// ตัวหลักใช้เวลา 5-16 วินาที จึงให้รอนานกว่าตัวสำรอง
export const GEMINI_FIRST_MS = 18000;
export const GEMINI_ATTEMPT_MS = 12000;

// รุ่น lite ตอบเร็วและไม่ค่อยล่ม จึงเป็นตัวสำรองลำดับแรก
export function geminiModels(requested) {
  let first = (requested || '').trim();
  if (!first || first.includes('2.5') || first.includes('3.0')) first = 'gemini-4-hydrogen';
  return [...new Set([
    first,
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3-flash-preview',
    'gemini-3.5-flash',
    'gemini-3.6-flash'
  ])];
}
