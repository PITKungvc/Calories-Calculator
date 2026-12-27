import test from 'node:test';
import assert from 'node:assert/strict';
import wn from '../js/workout-nutrition.js';

const { computeTodayWorkoutNutrition, computeWeeklyRecompSummary } = wn;

test('computeTodayWorkoutNutrition returns null on rest days', () => {
  const res = computeTodayWorkoutNutrition([{ date: '2026-12-26', totalVolume: 2000 }], '2026-12-27', { weight: 70 }, { protein: 40 }, 2000);
  assert.equal(res, null);
});

test('computeTodayWorkoutNutrition sums today sessions and computes post-workout macro targets', () => {
  const workouts = [
    { date: '2026-12-27', name: 'Push Day', totalVolume: 3200, totalSets: 14, durationSec: 2700, estBurnKcal: 234, prCount: 2 },
    { date: '2026-12-27', name: 'Core', totalVolume: 400, totalSets: 6, durationSec: 600, estBurnKcal: 52, prCount: 0 },
    { date: '2026-12-26', name: 'Old', totalVolume: 9999, totalSets: 20, durationSec: 3600, estBurnKcal: 300, prCount: 1 }
  ];
  const res = computeTodayWorkoutNutrition(workouts, '2026-12-27', { weight: 80 }, { protein: 80 }, 2000);
  assert.equal(res.sessionCount, 2);
  assert.equal(res.totalVolume, 3600);
  assert.equal(res.estBurnKcal, 286);
  assert.equal(res.prCount, 2);
  assert.equal(res.postProteinG, 28); // 80 * 0.35
  assert.equal(res.postCarbsG, 40); // round(286 * 0.14)
  assert.equal(res.netBudgetKcal, 2286);
  assert.equal(res.dailyProteinGap, 70); // target 150 - 80
});

test('computeWeeklyRecompSummary calculates 7-day bars, volume delta, weight delta, and Thai verdict', () => {
  const workouts = [
    { date: '2026-12-27', totalVolume: 3000, estBurnKcal: 220, totalSets: 12 },
    { date: '2026-12-25', totalVolume: 3600, estBurnKcal: 260, totalSets: 15 },
    { date: '2026-12-19', totalVolume: 5000, estBurnKcal: 350, totalSets: 20 }
  ];
  const weights = [
    { date: '2026-12-15', kg: 72.5 },
    { date: '2026-12-27', kg: 72.0 }
  ];
  const sum = computeWeeklyRecompSummary(workouts, weights, '2026-12-27');
  assert.equal(sum.thisWeekSessions, 2);
  assert.equal(sum.thisWeekVolume, 6600);
  assert.equal(sum.prevWeekVolume, 5000);
  assert.equal(sum.volumeDeltaPct, 32);
  assert.equal(sum.weightDeltaKg, -0.5);
  assert.equal(sum.dailyBars.length, 7);
  assert.ok(sum.verdict.includes('Body Recomp'));
});
