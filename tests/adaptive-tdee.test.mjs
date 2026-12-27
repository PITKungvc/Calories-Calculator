import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  computeAdaptiveTDEE,
  goalOffsetFromMode,
  normalizeGoalSource,
  shouldFormulaAutoUpdateGoal,
  resolveActiveTdee
} = require('../js/adaptive-tdee.js');
const { computeOnboardingPlan } = require('../js/onboarding.js');

test('goalOffsetFromMode matches onboarding GOAL_ADJUSTMENTS across all 6 modes', () => {
  const modes = ['lose_chill', 'lose_standard', 'lose_fast', 'maintain', 'gain_lean', 'gain_fast'];
  for (const mode of modes) {
    const plan = computeOnboardingPlan({
      gender: 'male',
      age: 26,
      height: 175,
      weight: 70,
      targetWeight: 65,
      activity: 1.55,
      goalMode: mode
    });
    const expectedOffset = plan.targetDailyCalories - plan.tdee;
    assert.equal(goalOffsetFromMode(mode), expectedOffset, `offset mismatch for ${mode}`);
  }
  assert.equal(goalOffsetFromMode('lose_aggressive'), -750);
});

test('computeAdaptiveTDEE reports not ready with insufficient weights', () => {
  const res = computeAdaptiveTDEE(
    [
      { date: '2026-12-21', kg: 70.0 },
      { date: '2026-12-22', kg: 69.9 }
    ],
    [
      { date: '2026-12-21', calories: 1800 },
      { date: '2026-12-22', calories: 1850 }
    ],
    { staticTdee: 2300, currentGoal: 1800, goalMode: 'lose_standard' }
  );
  assert.equal(res.ready, false);
  assert.equal(res.adaptiveTdee, 2300);
  assert.equal(res.recommendedGoal, 1800);
});

test('computeAdaptiveTDEE calculates ready recommendation using aligned mode offset and 1100 floor', () => {
  const dates = [
    '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23',
    '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'
  ];
  const weights = dates.map((d) => ({ date: d, kg: 70.0 }));
  const meals = dates.map((d) => ({ date: d, calories: 2100 }));

  const res = computeAdaptiveTDEE(weights, meals, {
    staticTdee: 2100,
    currentGoal: 1600,
    goalMode: 'lose_fast'
  });
  assert.equal(res.ready, true);
  assert.equal(res.adaptiveTdee, 2100);
  assert.equal(res.recommendedGoal, 1350);
  assert.equal(res.deltaFromCurrent, -250);

  const floorRes = computeAdaptiveTDEE(
    dates.map((d) => ({ date: d, kg: 55.0 })),
    dates.map((d) => ({ date: d, calories: 1500 })),
    { staticTdee: 1500, currentGoal: 1200, goalMode: 'lose_fast' }
  );
  assert.equal(floorRes.recommendedGoal, 1100);
});

test('goalSource helpers prevent formula auto-overwrite in adaptive and manual modes', () => {
  assert.equal(normalizeGoalSource('adaptive'), 'adaptive');
  assert.equal(normalizeGoalSource('manual'), 'manual');
  assert.equal(normalizeGoalSource('unknown'), 'formula');
  assert.equal(normalizeGoalSource(undefined), 'formula');

  assert.equal(shouldFormulaAutoUpdateGoal({ goal: 0, goalSource: 'adaptive' }), true);
  assert.equal(shouldFormulaAutoUpdateGoal({ goal: 1800 }), true);
  assert.equal(shouldFormulaAutoUpdateGoal({ goal: 1800, goalSource: 'formula' }), true);
  assert.equal(shouldFormulaAutoUpdateGoal({ goal: 1800, goalSource: 'adaptive' }), false);
  assert.equal(shouldFormulaAutoUpdateGoal({ goal: 1800, goalSource: 'manual' }), false);
});

test('resolveActiveTdee prefers adaptiveTdee only when goalSource is adaptive', () => {
  const adaptive = resolveActiveTdee(
    { goalSource: 'adaptive', adaptiveTdee: 2420 },
    { tdee: 2300 }
  );
  assert.deepEqual(adaptive, {
    tdee: 2420,
    source: 'adaptive',
    isAdaptive: true,
    subLabel: 'Adaptive'
  });

  const formula = resolveActiveTdee(
    { goalSource: 'formula', adaptiveTdee: 2420 },
    { tdee: 2300 }
  );
  assert.deepEqual(formula, {
    tdee: 2300,
    source: 'formula',
    isAdaptive: false,
    subLabel: 'kcal / วัน'
  });

  const manual = resolveActiveTdee(
    { goalSource: 'manual', adaptiveTdee: 2420 },
    { tdee: 2300 }
  );
  assert.deepEqual(manual, {
    tdee: 2300,
    source: 'manual',
    isAdaptive: false,
    subLabel: 'kcal / วัน'
  });

  const empty = resolveActiveTdee({ goalSource: 'adaptive' }, {});
  assert.equal(empty.tdee, null);
  assert.equal(empty.isAdaptive, false);
});
