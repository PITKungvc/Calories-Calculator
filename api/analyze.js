// ฐานข้อมูลสินค้าทางการร้านสะดวกซื้อ (7-Eleven, Lawson, Supermarket ในประเทศไทย)
import { matchOfficialProduct } from '../data/products.js';
import { isRateLimited, geminiModels, GEMINI_BUDGET_MS, GEMINI_FIRST_MS, GEMINI_ATTEMPT_MS } from './_guard.js';
import { identify, consumeQuota } from './_auth.js';

export const config = {
  maxDuration: 30
};

const VALID_MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const nonNegNum = (v, decimals = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return decimals > 0 ? Math.round(n * Math.pow(10, decimals)) / Math.pow(10, decimals) : Math.round(n);
};

// ข้ามส่วนที่เป็น chain-of-thought ของโมเดล Gemini 3/4 เพื่อดึงเฉพาะ JSON คำตอบจริง
export function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter(p => !p?.thought && typeof p?.text === 'string')
    .map(p => p.text)
    .join('')
    .trim();
}

// แปลงข้อความเป็น JSON โดยรองรับ markdown code fence และข้อความเกริ่นนำ/ปิดท้าย
export function parseAnalyzeJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Empty AI response');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const objStart = cleaned.indexOf('{');
    const arrStart = cleaned.indexOf('[');
    let start = -1;
    let end = -1;
    if (objStart !== -1 && (arrStart === -1 || objStart < arrStart)) {
      start = objStart;
      end = cleaned.lastIndexOf('}');
    } else if (arrStart !== -1) {
      start = arrStart;
      end = cleaned.lastIndexOf(']');
    }
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Invalid JSON from AI response');
  }
}

// รวมผลลัพธ์กรณี AI ส่งมาเป็น array และบังคับให้ค่าที่จำเป็นถูกต้องเสมอ
export function normalizeMealResult(parsed, fallbackName = '', fallbackMealType = 'lunch') {
  const safeFallbackType = VALID_MEAL_TYPES.includes(fallbackMealType) ? fallbackMealType : 'lunch';
  let obj = parsed;

  if (Array.isArray(parsed)) {
    const valid = parsed.filter(item => item && typeof item === 'object' && !Array.isArray(item));
    if (valid.length === 0) throw new Error('Empty meal array');
    if (valid.length === 1) {
      obj = valid[0];
    } else {
      const names = valid.map(it => String(it.name || '').trim()).filter(Boolean);
      const subItems = [];
      for (const it of valid) {
        if (Array.isArray(it.items) && it.items.length > 0) {
          subItems.push(...it.items);
        } else if (it.name) {
          subItems.push({
            name: String(it.name).trim(),
            portion: String(it.portion || '1 หน่วย').trim(),
            calories: nonNegNum(it.calories)
          });
        }
      }
      obj = {
        name: names.join(' + ') || fallbackName || 'อาหาร',
        meal_type: VALID_MEAL_TYPES.includes(valid[0].meal_type) ? valid[0].meal_type : safeFallbackType,
        portion: `${valid.length} รายการ`,
        calories: valid.reduce((s, it) => s + nonNegNum(it.calories), 0),
        protein_g: nonNegNum(valid.reduce((s, it) => s + nonNegNum(it.protein_g, 1), 0), 1),
        carbs_g: nonNegNum(valid.reduce((s, it) => s + nonNegNum(it.carbs_g, 1), 0), 1),
        fat_g: nonNegNum(valid.reduce((s, it) => s + nonNegNum(it.fat_g, 1), 0), 1),
        sugar_g: nonNegNum(valid.reduce((s, it) => s + nonNegNum(it.sugar_g, 1), 0), 1),
        sodium_mg: valid.reduce((s, it) => s + nonNegNum(it.sodium_mg), 0),
        fiber_g: nonNegNum(valid.reduce((s, it) => s + nonNegNum(it.fiber_g, 1), 0), 1),
        items: subItems,
        split_items: valid.map(it => ({
          name: String(it.name || 'อาหาร').trim() || 'อาหาร',
          meal_type: VALID_MEAL_TYPES.includes(it.meal_type) ? it.meal_type : safeFallbackType,
          portion: String(it.portion || '1 หน่วย').trim(),
          calories: nonNegNum(it.calories),
          protein_g: nonNegNum(it.protein_g, 1),
          carbs_g: nonNegNum(it.carbs_g, 1),
          fat_g: nonNegNum(it.fat_g, 1),
          sugar_g: nonNegNum(it.sugar_g, 1),
          sodium_mg: nonNegNum(it.sodium_mg),
          fiber_g: nonNegNum(it.fiber_g, 1),
          is_official: !!it.is_official,
          source: typeof it.source === 'string' && it.source.trim() ? it.source.trim() : 'ประมาณการโดย AI จากข้อความ'
        })),
        is_official: false,
        source: 'ประมาณการโดย AI จากข้อความ'
      };
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error('Invalid meal JSON');
  }

  const rawSplit = Array.isArray(obj.split_items) ? obj.split_items.filter(it => it && typeof it === 'object' && !Array.isArray(it)) : [];
  const normalizedSplit = rawSplit.length >= 2
    ? rawSplit.map(it => ({
        name: String(it.name || 'อาหาร').trim() || 'อาหาร',
        meal_type: VALID_MEAL_TYPES.includes(it.meal_type) ? it.meal_type : safeFallbackType,
        portion: String(it.portion || '1 หน่วย').trim(),
        calories: nonNegNum(it.calories),
        protein_g: nonNegNum(it.protein_g, 1),
        carbs_g: nonNegNum(it.carbs_g, 1),
        fat_g: nonNegNum(it.fat_g, 1),
        sugar_g: nonNegNum(it.sugar_g, 1),
        sodium_mg: nonNegNum(it.sodium_mg),
        fiber_g: nonNegNum(it.fiber_g, 1),
        is_official: !!it.is_official,
        source: typeof it.source === 'string' && it.source.trim() ? it.source.trim() : 'ประมาณการโดย AI จากข้อความ'
      }))
    : [];

  return {
    ...obj,
    name: String(obj.name || fallbackName || 'อาหาร').trim() || 'อาหาร',
    meal_type: VALID_MEAL_TYPES.includes(obj.meal_type) ? obj.meal_type : safeFallbackType,
    calories: nonNegNum(obj.calories),
    protein_g: nonNegNum(obj.protein_g, 1),
    carbs_g: nonNegNum(obj.carbs_g, 1),
    fat_g: nonNegNum(obj.fat_g, 1),
    sugar_g: nonNegNum(obj.sugar_g, 1),
    sodium_mg: nonNegNum(obj.sodium_mg),
    fiber_g: nonNegNum(obj.fiber_g, 1),
    ...(normalizedSplit.length >= 2 ? { split_items: normalizedSplit } : {}),
    is_official: !!obj.is_official,
    source: typeof obj.source === 'string' && obj.source.trim() ? obj.source.trim() : 'ประมาณการโดย AI'
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const who = await identify(req, res);
  if (!who) return;

  if (isRateLimited(req)) {
    return res.status(429).json({ error: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { model = 'gemini-4-hydrogen', text = '', meal_type = 'lunch', mode = 'food', remaining = null } = body;

    // รองรับทั้งภาพเดี่ยว (image, mimeType), หลายภาพต่อสินค้า (images) และโหมดข้อความ (text)
    let inputImages = [];
    if (Array.isArray(body.images) && body.images.length > 0) {
      inputImages = body.images;
    } else if (body.image) {
      inputImages = [{ data: body.image, mimeType: body.mimeType || 'image/jpeg' }];
    }

    // ทำความสะอาดและตรวจสอบข้อมูล base64 ของรูปภาพป้องกัน undefined
    // จำกัดจำนวนภาพและขนาดรวม เพื่อกันการใช้โควตาเกินจำเป็น
    inputImages = inputImages.slice(0, 4);
    const totalChars = inputImages.reduce((n, img) => n + String(img.data || img.base64 || '').length, 0);
    if (totalChars > 6 * 1024 * 1024) {
      return res.status(413).json({ error: 'รูปภาพมีขนาดใหญ่เกินไป' });
    }

    inputImages = inputImages.map(img => ({
      data: img.data || img.base64 || '',
      mimeType: img.mimeType || 'image/jpeg'
    })).filter(img => typeof img.data === 'string' && img.data.length > 0);

    const trimmedText = text.trim();
    if (inputImages.length === 0 && !trimmedText) {
      return res.status(400).json({ error: 'Image data or text description is required' });
    }

    if (!(await consumeQuota(who, res))) return;

    const isTextMode = inputImages.length === 0 && trimmedText.length > 0;
    const isMenuScan = mode === 'menu_scan';

    const remCal = Number(remaining?.calories ?? 600);
    const remP = Number(remaining?.protein ?? 40);
    const remSodium = Number(remaining?.sodium ?? 1200);

    const prompt = isMenuScan
      ? `คุณคือ AI โภชนาการผู้ช่วยตัดสินใจ "ก่อนสั่งอาหาร" สำหรับคนไทย
ผู้ใช้ส่งรูปหน้าเมนูร้านอาหาร / แคปหน้าจอ GrabFood / หรือของในตู้เย็น พร้อมโควต้าที่เหลือของวันนี้:
- แคลอรี่ที่เหลือวันนี้: ~${Math.max(0, Math.round(remCal))} kcal
- โปรตีนที่ยังต้องการเพิ่ม: ~${Math.max(0, Math.round(remP))} g
- โซเดียมที่ยังเหลือได้: ~${Math.max(0, Math.round(remSodium))} mg
${trimmedText ? `- ความต้องการเพิ่มเติมของผู้ใช้: "${trimmedText}"` : ''}

งานของคุณ:
1. อ่านเมนูหรือวัตถุดิบทั้งหมดในรูป
2. คัดเลือก 3 เมนูที่ดีที่สุดและเหมาะกับโควต้าวันนี้ที่สุด (เรียงอันดับ 1 ถึง 3)
3. ประเมินแคลอรี่, โปรตีน, คาร์บ, ไขมัน, น้ำตาล, โซเดียม, ไฟเบอร์ ของแต่ละเมนู พร้อมเหตุผลสั้นๆ และ "ทริคสั่งแม่ค้า" เพื่อลดแคล/โซเดียม

ตอบกลับเป็น JSON รูปแบบนี้เท่านั้น:
{
  "mode": "menu_scan",
  "summary": "สรุปภาพรวมสั้นๆ 1 ประโยคว่าควรเลือกแนวไหน",
  "recommendations": [
    {
      "rank": 1,
      "name": "ชื่อเมนูที่แนะนำ",
      "calories": 420,
      "protein_g": 32,
      "carbs_g": 45,
      "fat_g": 12,
      "sugar_g": 3,
      "sodium_mg": 650,
      "fiber_g": 4,
      "reason": "โปรตีนสูง พอดีกับโควต้าที่เหลือ",
      "tip": "สั่งไม่หนัง แยกน้ำจิ้ม ช่วยลดได้ ~120 kcal"
    }
  ]
}`
      : isTextMode 
      ? `คุณคือ AI ผู้เชี่ยวชาญด้านโภชนาการและฐานข้อมูลสินค้าอาหารไทย/สากล
ผู้ใช้พิมพ์ระบุรายการอาหารหรือเครื่องดื่มที่ทาน (เนื่องจากทานหมดแล้วหรือไม่ได้ถ่ายรูปไว้):
"${trimmedText}"

กฎสำคัญในการประมวลผล:
1. หากตรงกับสินค้าในร้านสะดวกซื้อ / แบรนด์ทางการ (เช่น Cielo, เซียโล่, อกไก่นุ่ม CP, นมเมจิ ไฮโปรตีน, โค้กซีโร่, เลย์, มาม่า ฯลฯ):
   - ดึงตัวเลขแคลอรี่, โปรตีน, คาร์บ, ไขมัน, น้ำตาล (sugar_g) และโซเดียม (sodium_mg) ตามฐานข้อมูลทางการของผู้ผลิต 100%
   - กำหนดค่า is_official: true และระบุ source เช่น "ฐานข้อมูลทางการ 7-Eleven / ผู้ผลิต"
2. ระวังเป็นพิเศษกับกลุ่ม "เครื่องดื่ม 0 แคลอรี / 0% น้ำตาล / ไม่มีน้ำตาล (Zero Sugar / 0 Calorie)" เช่น Cielo (เซียโล่ สปาร์คกลิ้งโซดา 0 แคล), Singha Lemon Soda 0 Cal, Coke Zero, Pepsi No Sugar, Mansome 0% Sugar:
   - เครื่องดื่มกลุ่มนี้ แคลอรี่ต้องเป็น 0, โปรตีน 0, ไขมัน 0, คาร์บ 0, น้ำตาล (sugar_g) 0 (โซเดียมอิงตามฉลากขวด เช่น Cielo แอปเปิ้ล 600ml = 160 mg)
   - ห้ามประเมินเป็นเครื่องดื่มหวานหรือน้ำอัดลมปกติเด็ดขาด
3. หากเป็นอาหารปรุงสด / อาหารตามสั่ง / สตรีทฟู้ด (เช่น ข้าวกะเพราไก่ไข่ดาว, ข้าวมันไก่, ส้มตำไทย, สเต๊ก):
   - คำนวณปริมาณแคลอรี่ Macro (โปรตีน คาร์บ ไขมัน น้ำตาล โซเดียม) ตามสูตรมาตรฐานอาหารไทย
   - กำหนดค่า is_official: false และระบุ source: "ประมาณการโดย AI จากข้อความ"
4. หากผู้ใช้ระบุ "อาหารหรือเครื่องดื่มตั้งแต่ 2 อย่างขึ้นไปแยกกันชัดเจน" (เช่น "อกไก่นุ่ม 1 ซอง + ไข่ต้ม 2 ฟอง + กาแฟดำ" หรือ "ข้าวกะเพราไก่ กับ น้ำส้ม"):
   - ให้ใส่แต่ละรายการลงใน array "split_items" พร้อมค่าแคลอรี่/สารอาหารครบทุกช่องของแต่ละรายการ และใส่ผลรวมไว้ที่ฟิลด์ระดับบนสุด
   - หากมีเพียง 1 เมนูเดียว ให้เว้น "split_items" เป็น []

ตอบกลับเป็นรูปแบบ JSON เดียวนี้เท่านั้น:
{
  "name": "ชื่ออาหารหรือชื่อสินค้าทางการพร้อมแบรนด์",
  "meal_type": "${meal_type}",
  "portion": "1 จาน หรือ 1 ซอง (90g) หรือ 1 ขวด (600ml)",
  "calories": 450,
  "protein_g": 20.0,
  "carbs_g": 55.0,
  "fat_g": 15.0,
  "sugar_g": 4.0,
  "sodium_mg": 780,
  "fiber_g": 3.5,
  "items": [
    { "name": "ข้าวสวย", "portion": "180g", "calories": 230 },
    { "name": "กะเพราหมูสับ+น้ำมันผัด", "portion": "120g", "calories": 220 }
  ],
  "split_items": [],
  "is_official": false,
  "source": "ประมาณการโดย AI จากข้อความ"
}`
      : `คุณคือ AI ผู้เชี่ยวชาญด้านโภชนาการและฐานข้อมูลสินค้าอาหารไทย/สากล
วิเคราะห์ภาพอาหารหรือสินค้าในชุดภาพนี้อย่างละเอียด:
${trimmedText ? `หมายเหตุ/รายละเอียดเพิ่มเติมที่ผู้ใช้ระบุ: "${trimmedText}"\n(คำเตือน: โปรดนำรายละเอียดที่ผู้ใช้พิมพ์นี้ไปร่วมประมวลผลด้วย เช่น สั่งหวานน้อย, ข้าวครึ่งจาน, เพิ่มไข่ดาว, ไม่หนัง, พิเศษเนื้อ หรือระบุชื่อเมนูชัดเจน ให้ปรับปริมาณแคลอรี่และสารอาหาร Macro ให้สอดคล้องกับรายละเอียดนี้อย่างแม่นยำ)\n` : ''}
(ผู้ใช้อาจส่งภาพของสินค้าเดียวกันหลายมุม เช่น ภาพที่ 1 เป็นหน้าซอง/ขวด และภาพที่ 2+ เป็นตารางโภชนาการ Nutrition Facts หรือฉลาก GDA หวานมันเค็ม ด้านหลังหรือด้านข้าง)

กฎสำคัญในการประมวลผล:
1. หากมีภาพ "ตารางโภชนาการ (Nutrition Facts)" หรือ "ฉลากหวานมันเค็ม (GDA)" ให้ดึงตัวเลข แคลอรี่, โปรตีน, คาร์บ, ไขมัน, น้ำตาล (sugar_g), โซเดียม (sodium_mg) ตามที่พิมพ์อยู่บนตารางจริง 100%
2. ใช้ภาพหน้าซอง/ขวดประกอบเพื่อระบุชื่อสินค้าพร้อมแบรนด์ทางการ (เช่น เครื่องดื่ม Cielo สปาร์คกลิ้ง, อกไก่นุ่ม CP, แซนวิช 7-Eleven) และระบุ portion ตามขนาดบรรจุจริง
3. ระวังเป็นพิเศษกับกลุ่ม "เครื่องดื่ม 0 แคลอรี / 0% น้ำตาล / ไม่มีน้ำตาล (Zero Sugar / 0 Calorie)" เช่น Cielo (เซียโล่ สปาร์คกลิ้งโซดา 0 แคล), Singha Lemon Soda 0 Cal, Coke Zero, Pepsi No Sugar, Mansome 0% Sugar:
   - เครื่องดื่มกลุ่มนี้ แคลอรี่ต้องเป็น 0, โปรตีน 0, ไขมัน 0, คาร์บ 0, น้ำตาล (sugar_g) 0 (โซเดียมอิงตามที่อ่านได้จากตารางฉลากหลังขวด เช่น 160 mg สำหรับ Cielo แอปเปิ้ล)
   - ห้ามประเมินเป็นเครื่องดื่มหวานหรือน้ำอัดลมปกติเด็ดขาด
4. หากเป็น "อาหารปรุงสด / อาหารตามสั่ง / สตรีทฟู้ด":
   - ประเมินปริมาณ แคลอรี่ Macro พร้อมประเมิน น้ำตาล (sugar_g) และ โซเดียม (sodium_mg) ตามสูตรมาตรฐาน
   - กำหนดค่า is_official: false และระบุ source: "ประมาณการโดย AI"

ตอบกลับเป็นรูปแบบ JSON เดียวนี้เท่านั้น:
{
  "name": "ชื่ออาหารหรือชื่อสินค้าทางการพร้อมแบรนด์",
  "meal_type": "${meal_type}",
  "portion": "1 ซอง (90g) หรือ 1 จาน หรือ 1 ขวด (600ml)",
  "calories": 0,
  "protein_g": 0.0,
  "carbs_g": 0.0,
  "fat_g": 0.0,
  "sugar_g": 0.0,
  "sodium_mg": 160,
  "fiber_g": 0.0,
  "items": [
    { "name": "ชื่อส่วนประกอบหลัก", "portion": "ปริมาณ", "calories": 0 }
  ],
  "is_official": true,
  "source": "ฉลากทางการ 7-Eleven / AJE Thai"
}`;

    const modelsToTry = geminiModels(model);

    let lastError = null;
    const deadline = Date.now() + GEMINI_BUDGET_MS;

    for (const currentModel of modelsToTry) {
      const attemptMs = Math.min(currentModel === modelsToTry[0] ? GEMINI_FIRST_MS : GEMINI_ATTEMPT_MS, deadline - Date.now());
      if (attemptMs < 1000) break;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${apiKey}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), attemptMs);

      // สร้าง content parts รวมข้อความและรูปภาพทั้งหมดในชุด
      const contentParts = [{ text: prompt }];
      for (const img of inputImages) {
        contentParts.push({
          inline_data: {
            mime_type: img.mimeType || 'image/jpeg',
            data: img.data
          }
        });
      }

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: contentParts
              }
            ],
            generationConfig: {
              response_mime_type: 'application/json'
            }
          })
        });

        clearTimeout(timeoutId);

        const rawResp = await response.text();
        let data = {};
        try { data = JSON.parse(rawResp); } catch {}
        if (!response.ok) {
          lastError = data.error?.message || `HTTP ${response.status}`;
          console.warn(`[Gemini API] ${currentModel} error (${response.status}): ${lastError}. Trying fallback model...`);
          continue;
        }

        const textContent = extractGeminiText(data);
        if (textContent) {
          let parsed = parseAnalyzeJson(textContent);

          if (isMenuScan) {
            const recs = Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 3) : [];
            return res.status(200).json({
              mode: 'menu_scan',
              summary: String(parsed.summary || 'คัดเมนูที่เหมาะกับโควต้าวันนี้ให้แล้ว'),
              recommendations: recs.map((r, i) => ({
                rank: i + 1,
                name: String(r?.name || 'เมนูแนะนำ'),
                calories: Math.max(0, Math.round(Number(r?.calories) || 0)),
                protein_g: Math.max(0, Math.round((Number(r?.protein_g) || 0) * 10) / 10),
                carbs_g: Math.max(0, Math.round((Number(r?.carbs_g) || 0) * 10) / 10),
                fat_g: Math.max(0, Math.round((Number(r?.fat_g) || 0) * 10) / 10),
                sugar_g: Math.max(0, Math.round((Number(r?.sugar_g) || 0) * 10) / 10),
                sodium_mg: Math.max(0, Math.round(Number(r?.sodium_mg) || 0)),
                fiber_g: Math.max(0, Math.round((Number(r?.fiber_g) || 0) * 10) / 10),
                reason: String(r?.reason || ''),
                tip: String(r?.tip || '')
              }))
            });
          }

          parsed = normalizeMealResult(parsed, trimmedText, meal_type);

          // ตรวจสอบกับฐานข้อมูลสินค้าทางการสำหรับแต่ละรายการใน split_items (ถ้ามี)
          if (Array.isArray(parsed.split_items) && parsed.split_items.length >= 2) {
            let anySplitMatched = false;
            parsed.split_items = parsed.split_items.map(it => {
              const hit = matchOfficialProduct(it.name);
              if (!hit) return it;
              anySplitMatched = true;
              return {
                ...it,
                name: hit.name,
                calories: hit.calories,
                protein_g: hit.protein_g,
                carbs_g: hit.carbs_g,
                fat_g: hit.fat_g,
                sugar_g: hit.sugar_g !== undefined ? hit.sugar_g : it.sugar_g,
                sodium_mg: hit.sodium_mg !== undefined ? hit.sodium_mg : it.sodium_mg,
                portion: hit.portion || it.portion,
                is_official: true,
                source: hit.source
              };
            });
            if (anySplitMatched) {
              parsed.name = parsed.split_items.map(it => it.name).join(' + ');
              parsed.calories = parsed.split_items.reduce((s, it) => s + nonNegNum(it.calories), 0);
              parsed.protein_g = nonNegNum(parsed.split_items.reduce((s, it) => s + nonNegNum(it.protein_g, 1), 0), 1);
              parsed.carbs_g = nonNegNum(parsed.split_items.reduce((s, it) => s + nonNegNum(it.carbs_g, 1), 0), 1);
              parsed.fat_g = nonNegNum(parsed.split_items.reduce((s, it) => s + nonNegNum(it.fat_g, 1), 0), 1);
              parsed.sugar_g = nonNegNum(parsed.split_items.reduce((s, it) => s + nonNegNum(it.sugar_g, 1), 0), 1);
              parsed.sodium_mg = parsed.split_items.reduce((s, it) => s + nonNegNum(it.sodium_mg), 0);
              parsed.fiber_g = nonNegNum(parsed.split_items.reduce((s, it) => s + nonNegNum(it.fiber_g, 1), 0), 1);
              parsed.items = parsed.split_items.map(it => ({
                name: it.name,
                portion: it.portion,
                calories: it.calories
              }));
            }
          }

          // ตรวจสอบกับฐานข้อมูลสินค้าทางการในระบบเพื่อความแม่นยำ 100%
          const matchedOfficial = (!Array.isArray(parsed.split_items) || parsed.split_items.length < 2) && typeof parsed.name === 'string' && parsed.name
            ? matchOfficialProduct(parsed.name)
            : null;
          if (matchedOfficial) {
            const scannedSodium = Number(parsed.sodium_mg) || 0;
            const scannedSugar = Number(parsed.sugar_g) || 0;

            parsed.name = matchedOfficial.name;
            parsed.calories = matchedOfficial.calories;
            parsed.protein_g = matchedOfficial.protein_g;
            parsed.carbs_g = matchedOfficial.carbs_g;
            parsed.fat_g = matchedOfficial.fat_g;
            // หากสแกนเห็นตัวเลขจากตารางฉลากชัดเจน ให้ใช้ค่าจากฉลากจริง ถ้าไม่เห็นให้ใช้ฐานข้อมูลทางการ
            parsed.sugar_g = matchedOfficial.sugar_g !== undefined ? matchedOfficial.sugar_g : scannedSugar;
            parsed.sodium_mg = scannedSodium > 0 ? scannedSodium : matchedOfficial.sodium_mg;
            parsed.portion = matchedOfficial.portion;
            parsed.is_official = true;
            parsed.source = matchedOfficial.source;
          }

          // ตรวจสอบค่าเริ่มต้นให้เป็นตัวเลขเสมอ
          parsed.sugar_g = Number(parsed.sugar_g) || 0;
          parsed.sodium_mg = Number(parsed.sodium_mg) || 0;
          parsed.fiber_g = Number(parsed.fiber_g) || 0;
          parsed.items = Array.isArray(parsed.items)
            ? parsed.items.slice(0, 8).map(it => ({
                name: String(it?.name || '').trim(),
                portion: String(it?.portion || '').trim(),
                calories: Math.max(0, Math.round(Number(it?.calories) || 0))
              })).filter(it => it.name)
            : [];

          // Auto-Save Crowdsource Database (ถ้าตั้งค่า Supabase ไว้จะบันทึกอัตโนมัติในพื้นหลัง)
          const supabaseUrl = process.env.SUPABASE_URL;
          const supabaseKey = process.env.SUPABASE_ANON_KEY;
          if (supabaseUrl && supabaseKey && parsed.is_official && parsed.name) {
            fetch(`${supabaseUrl}/rest/v1/verified_products`, {
              method: 'POST',
              headers: {
                'apikey': supabaseKey,
                'Authorization': `Bearer ${supabaseKey}`,
                'Content-Type': 'application/json',
                'Prefer': 'resolution=merge-duplicates'
              },
              body: JSON.stringify({
                name: parsed.name,
                calories: parsed.calories,
                protein_g: parsed.protein_g,
                carbs_g: parsed.carbs_g,
                fat_g: parsed.fat_g,
                sugar_g: parsed.sugar_g,
                sodium_mg: parsed.sodium_mg,
                portion: parsed.portion,
                source: parsed.source || 'Auto-Verified by AI Scan',
                verified_at: new Date().toISOString()
              })
            }).catch(err => console.warn('Supabase auto-save background error:', err.message));
          }

          return res.status(200).json(parsed);
        }
      } catch (err) {
        clearTimeout(timeoutId);
        lastError = err.name === 'AbortError' ? `${currentModel} timed out` : err.message;
        console.warn(`[Gemini API] ${currentModel} exception: ${lastError}. Trying fallback model...`);
      }
    }

    return res.status(503).json({ error: lastError || 'Server busy, please retry in a moment.' });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
