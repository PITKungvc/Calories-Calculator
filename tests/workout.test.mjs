import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  getTrackingMode,
  cycleSetType,
  formatSetBadge,
  calcBarbellPlates,
  calcEpley1RM
} = require('../js/workout.js');

test('getTrackingMode distinguishes weight, bodyweight, duration, and cardio exercises', () => {
  assert.equal(getTrackingMode({ id: 'bench_press_bb', name: 'Bench Press', eq: 'Barbell', muscle: 'chest' }), 'weight_reps');
  assert.equal(getTrackingMode({ id: 'push_up', name: 'Push Up', eq: 'Bodyweight', muscle: 'chest' }), 'bodyweight_reps');
  assert.equal(getTrackingMode({ id: 'plank', name: 'Plank (วินาที)', eq: 'Bodyweight', muscle: 'core' }), 'duration_sec');
  assert.equal(getTrackingMode({ id: 'incline_walk', name: 'Incline Treadmill Walk', eq: 'Machine', muscle: 'cardio' }), 'cardio_min');
  assert.equal(getTrackingMode({ id: 'custom_hold', name: 'Dead Hang (วินาที)', eq: 'Bodyweight', muscle: 'back' }), 'duration_sec');
});

test('cycleSetType cycles normal -> warmup -> dropset -> failure -> normal', () => {
  assert.equal(cycleSetType('normal'), 'warmup');
  assert.equal(cycleSetType('warmup'), 'dropset');
  assert.equal(cycleSetType('dropset'), 'failure');
  assert.equal(cycleSetType('failure'), 'normal');
  assert.equal(cycleSetType(undefined), 'warmup');
});

test('formatSetBadge renders W/D/F letters and working set numbers', () => {
  assert.equal(formatSetBadge('warmup', 0), 'W');
  assert.equal(formatSetBadge('dropset', 2), 'D');
  assert.equal(formatSetBadge('failure', 3), 'F');
  assert.equal(formatSetBadge('normal', 1), '1');
  assert.equal(formatSetBadge('normal', 4), '4');
});

test('calcBarbellPlates handles standard 20kg bar, 15kg bar, lighter target, and remainders', () => {
  const s1 = calcBarbellPlates(100, 20);
  assert.equal(s1.perSideKg, 40);
  assert.equal(s1.achievedKg, 100);
  assert.equal(s1.remainderKg, 0);
  assert.deepEqual(s1.plates, [{ kg: 20, count: 2 }]);

  const s2 = calcBarbellPlates(62.5, 20);
  assert.equal(s2.perSideKg, 21.25);
  assert.equal(s2.achievedKg, 62.5);
  assert.deepEqual(s2.plates, [{ kg: 20, count: 1 }, { kg: 1.25, count: 1 }]);

  const s3 = calcBarbellPlates(45, 15);
  assert.equal(s3.perSideKg, 15);
  assert.equal(s3.achievedKg, 45);
  assert.deepEqual(s3.plates, [{ kg: 15, count: 1 }]);

  const s4 = calcBarbellPlates(15, 20);
  assert.equal(s4.perSideKg, 0);
  assert.equal(s4.achievedKg, 20);
  assert.deepEqual(s4.plates, []);

  const s5 = calcBarbellPlates(61, 20);
  assert.equal(s5.achievedKg, 60);
  assert.equal(s5.remainderKg, 1);
});

test('calcEpley1RM returns expected 1RM estimates', () => {
  assert.equal(calcEpley1RM(100, 1), 100);
  assert.equal(calcEpley1RM(100, 10), 133.3);
  assert.equal(calcEpley1RM(0, 10), 0);
});
