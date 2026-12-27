import test from 'node:test';
import assert from 'node:assert/strict';
import syncMerge from '../js/sync-merge.js';

const { mergeCloudAndLocal } = syncMerge;

test('mergeCloudAndLocal preserves newer cloud meals logged after 17:00 when stale local device is dirty', () => {
  const cloudData = {
    calsnap_v1_meals: JSON.stringify([
      { id: 1001, date: '2026-12-26', name: 'ข้าวเที่ยง', calories: 600 },
      { id: 1002, date: '2026-12-26', name: 'มื้อเย็นหลัง 17:00', calories: 850 },
      { id: 1003, date: '2026-12-26', name: 'ของหวานดึก', calories: 450 }
    ]),
    calsnap_v1_water: JSON.stringify({ '2026-12-26': 2000 })
  };
  const localData = {
    calsnap_v1_meals: JSON.stringify([
      { id: 1001, date: '2026-12-26', name: 'ข้าวเที่ยง', calories: 600 }
    ]),
    calsnap_v1_water: JSON.stringify({ '2026-12-26': 1250 }),
    calsnap_calorie_bank: JSON.stringify({ balance: 100, lastSavedDate: '2026-12-26' })
  };

  const res = mergeCloudAndLocal(cloudData, localData);
  assert.equal(res.addedFromCloud, true);

  const mergedMeals = JSON.parse(res.data.calsnap_v1_meals);
  assert.equal(mergedMeals.length, 3);
  assert.deepEqual(mergedMeals.map(m => m.id), [1003, 1002, 1001]);

  const mergedWater = JSON.parse(res.data.calsnap_v1_water);
  assert.equal(mergedWater['2026-12-26'], 2000);
});

test('mergeCloudAndLocal unions weights by date sorted ascending and keeps local edit on same date', () => {
  const cloudData = {
    calsnap_v1_weights: JSON.stringify([
      { date: '2026-12-25', kg: 71.0 },
      { date: '2026-12-26', kg: 70.8 }
    ])
  };
  const localData = {
    calsnap_v1_weights: JSON.stringify([
      { date: '2026-12-26', kg: 70.5 },
      { date: '2026-12-27', kg: 70.4 }
    ])
  };

  const res = mergeCloudAndLocal(cloudData, localData);
  const weights = JSON.parse(res.data.calsnap_v1_weights);
  assert.deepEqual(weights, [
    { date: '2026-12-25', kg: 71.0 },
    { date: '2026-12-26', kg: 70.5 },
    { date: '2026-12-27', kg: 70.4 }
  ]);
});

test('mergeCloudAndLocal returns addedFromCloud=false when local already has all cloud items', () => {
  const data = {
    calsnap_v1_meals: JSON.stringify([{ id: 1001, date: '2026-12-26', name: 'A', calories: 500 }])
  };
  const res = mergeCloudAndLocal(data, data);
  assert.equal(res.addedFromCloud, false);
});

test('mergeCloudAndLocal unions calsnap_v1_waist by date sorted ascending and keeps local edit on same date', () => {
  const cloudData = {
    calsnap_v1_waist: JSON.stringify([
      { date: '2026-12-25', cm: 83.5 },
      { date: '2026-12-26', cm: 83.0 }
    ])
  };
  const localData = {
    calsnap_v1_waist: JSON.stringify([
      { date: '2026-12-26', cm: 82.8 },
      { date: '2026-12-27', cm: 82.5 }
    ])
  };

  const res = mergeCloudAndLocal(cloudData, localData);
  assert.equal(res.addedFromCloud, true);
  assert.deepEqual(JSON.parse(res.data.calsnap_v1_waist), [
    { date: '2026-12-25', cm: 83.5 },
    { date: '2026-12-26', cm: 82.8 },
    { date: '2026-12-27', cm: 82.5 }
  ]);
});
