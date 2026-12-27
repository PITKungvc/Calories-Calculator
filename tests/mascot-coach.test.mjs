import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  getMascotContextMessage,
  getCelebrationMessage
} = require('../js/mascot-coach.js');

test('getMascotContextMessage greets in morning when no meals logged', () => {
  const res = getMascotContextMessage({
    mealCount: 0,
    hour: 8,
    totalCal: 0,
    goalCal: 2000,
    totalProtein: 0,
    targetProtein: 130,
    waterMl: 0,
    waterTargetMl: 2200
  });
  assert.equal(res.mood, 'greet');
  assert.ok(res.bubble.includes('มื้อแรก'));
  assert.ok(res.prompt.length > 0);
});

test('getMascotContextMessage nudges after 11:00 when no meals logged', () => {
  const res = getMascotContextMessage({
    mealCount: 0,
    hour: 14,
    totalCal: 0,
    goalCal: 2000
  });
  assert.equal(res.mood, 'nudge');
  assert.ok(res.bubble.includes('ยังไม่ได้จด'));
});

test('getMascotContextMessage prioritizes post-workout protein gap', () => {
  const res = getMascotContextMessage({
    mealCount: 1,
    hasWorkoutToday: true,
    hour: 17,
    totalCal: 700,
    goalCal: 2000,
    totalProtein: 50,
    targetProtein: 140
  });
  assert.equal(res.mood, 'workout');
  assert.ok(res.bubble.includes('90g'));
  assert.ok(res.prompt.includes('90g'));
});

test('getMascotContextMessage stays calm when calories exceed 105% of goal', () => {
  const res = getMascotContextMessage({
    mealCount: 3,
    hour: 20,
    totalCal: 2200,
    goalCal: 2000,
    totalProtein: 110,
    targetProtein: 130
  });
  assert.equal(res.mood, 'calm');
  assert.ok(res.bubble.includes('พรุ่งนี้'));
});

test('getMascotContextMessage celebrates when calories are 85-105% of goal', () => {
  const res = getMascotContextMessage({
    mealCount: 3,
    hour: 19,
    totalCal: 1900,
    goalCal: 2000,
    totalProtein: 120,
    targetProtein: 130
  });
  assert.equal(res.mood, 'proud');
  assert.ok(res.bubble.includes('เป๊ะมาก'));
});

test('getMascotContextMessage warns about afternoon protein gap below 55%', () => {
  const res = getMascotContextMessage({
    mealCount: 1,
    hour: 15,
    totalCal: 600,
    goalCal: 2000,
    totalProtein: 40,
    targetProtein: 120,
    waterMl: 1500,
    waterTargetMl: 2000
  });
  assert.equal(res.mood, 'protein');
  assert.ok(res.bubble.includes('80g'));
});

test('getMascotContextMessage nudges water intake after noon when below 40%', () => {
  const res = getMascotContextMessage({
    mealCount: 2,
    hour: 14,
    totalCal: 1000,
    goalCal: 2000,
    totalProtein: 80,
    targetProtein: 120,
    waterMl: 500,
    waterTargetMl: 2000
  });
  assert.equal(res.mood, 'water');
  assert.ok(res.bubble.includes('จิบน้ำ'));
});

test('getMascotContextMessage defaults to remaining calories message', () => {
  const res = getMascotContextMessage({
    mealCount: 2,
    hour: 14,
    totalCal: 1100,
    goalCal: 2000,
    totalProtein: 85,
    targetProtein: 120,
    waterMl: 1400,
    waterTargetMl: 2000
  });
  assert.equal(res.mood, 'ready');
  assert.ok(res.bubble.includes('900'));
});

test('getCelebrationMessage covers all celebration types and fallback', () => {
  assert.ok(getCelebrationMessage('first_meal').includes('มื้อแรก'));
  assert.ok(getCelebrationMessage('meal_saved').includes('จดเรียบร้อย'));
  assert.ok(getCelebrationMessage('protein_hit').includes('โปรตีน'));
  assert.ok(getCelebrationMessage('water_hit').includes('100%'));
  assert.ok(getCelebrationMessage('other').length > 0);
});
