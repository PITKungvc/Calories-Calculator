import test from 'node:test';
import assert from 'node:assert/strict';
import { extractGeminiText, parseAnalyzeJson, normalizeMealResult } from '../api/analyze.js';

test('extractGeminiText skips thought parts and extracts final JSON text', () => {
  const data = {
    candidates: [
      {
        content: {
          parts: [
            { thought: true, text: 'Let me calculate calories for pad krapow...' },
            { text: '{"name":"ข้าวกะเพราไก่","calories":480}' }
          ]
        }
      }
    ]
  };
  assert.equal(extractGeminiText(data), '{"name":"ข้าวกะเพราไก่","calories":480}');
});

test('parseAnalyzeJson handles markdown fences and surrounding prose', () => {
  const fenced = '```json\n{"name":"อกไก่นุ่ม CP","calories":100}\n```';
  assert.deepEqual(parseAnalyzeJson(fenced), { name: 'อกไก่นุ่ม CP', calories: 100 });

  const withProse = 'ผลวิเคราะห์:\n{"name":"ส้มตำไทย","calories":120}\nเรียบร้อยครับ';
  assert.deepEqual(parseAnalyzeJson(withProse), { name: 'ส้มตำไทย', calories: 120 });

  assert.throws(() => parseAnalyzeJson(''));
  assert.throws(() => parseAnalyzeJson('ไม่ใช่ JSON เลย'));
});

test('normalizeMealResult merges multi-item array into one combined meal and preserves split_items', () => {
  const arr = [
    { name: 'ข้าวกะเพราไก่ไข่ดาว', meal_type: 'lunch', portion: '1 จาน', calories: 580, protein_g: 28.4, carbs_g: 62.2, fat_g: 22.1, sugar_g: 4.5, sodium_mg: 980, fiber_g: 2.5 },
    { name: 'น้ำส้ม', meal_type: 'snack', portion: '1 แก้ว', calories: 110, protein_g: 1.2, carbs_g: 26.3, fat_g: 0.2, sugar_g: 22, sodium_mg: 10, fiber_g: 0.5 }
  ];
  const merged = normalizeMealResult(arr, 'ข้าวกะเพราไก่ไข่ดาว + น้ำส้ม', 'dinner');
  assert.equal(merged.name, 'ข้าวกะเพราไก่ไข่ดาว + น้ำส้ม');
  assert.equal(merged.meal_type, 'lunch');
  assert.equal(merged.calories, 690);
  assert.equal(merged.protein_g, 29.6);
  assert.equal(merged.carbs_g, 88.5);
  assert.equal(merged.fat_g, 22.3);
  assert.equal(merged.sugar_g, 26.5);
  assert.equal(merged.sodium_mg, 990);
  assert.equal(merged.fiber_g, 3);
  assert.equal(merged.items.length, 2);
  assert.equal(merged.split_items.length, 2);
  assert.equal(merged.split_items[0].name, 'ข้าวกะเพราไก่ไข่ดาว');
  assert.equal(merged.split_items[1].calories, 110);
  assert.equal(merged.is_official, false);
});

test('normalizeMealResult preserves and sanitizes explicit split_items array', () => {
  const res = normalizeMealResult({
    name: 'อกไก่นุ่ม + ไข่ต้ม 2 ฟอง',
    calories: 240,
    split_items: [
      { name: 'อกไก่นุ่ม', calories: 100, protein_g: 20, meal_type: 'invalid' },
      { name: 'ไข่ต้ม 2 ฟอง', calories: -140, protein_g: 12.6 }
    ]
  }, 'fallback', 'lunch');
  assert.equal(res.split_items.length, 2);
  assert.equal(res.split_items[0].meal_type, 'lunch');
  assert.equal(res.split_items[1].calories, 0);
  assert.equal(res.split_items[1].protein_g, 12.6);
});

test('normalizeMealResult unwraps 1-item array and rejects invalid payloads', () => {
  const single = normalizeMealResult([{ name: 'ข้าวต้มหมู', calories: 250 }], 'fallback', 'breakfast');
  assert.equal(single.name, 'ข้าวต้มหมู');
  assert.equal(single.meal_type, 'breakfast');
  assert.equal(single.calories, 250);

  assert.throws(() => normalizeMealResult([], 'x', 'lunch'));
  assert.throws(() => normalizeMealResult(null, 'x', 'lunch'));
  assert.throws(() => normalizeMealResult('text', 'x', 'lunch'));
});

test('normalizeMealResult defaults missing/invalid fields safely', () => {
  const res = normalizeMealResult(
    { name: '', meal_type: 'invalid_type', calories: -100, protein_g: 'abc', carbs_g: 30.25, fat_g: null },
    'ก๋วยเตี๋ยวเรือ',
    'dinner'
  );
  assert.equal(res.name, 'ก๋วยเตี๋ยวเรือ');
  assert.equal(res.meal_type, 'dinner');
  assert.equal(res.calories, 0);
  assert.equal(res.protein_g, 0);
  assert.equal(res.carbs_g, 30.3);
  assert.equal(res.fat_g, 0);
});
