import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  computeOnboardingPlan,
  suggestGoalMode,
  validateStepValue,
  shouldShowOnboarding
} = require('../js/onboarding.js');

test('computeOnboardingPlan computes Mifflin-St Jeor BMR, TDEE, target calories, protein, and projection for male weight loss', () => {
  const plan = computeOnboardingPlan({
    gender: 'male',
    age: 25,
    height: 175,
    weight: 70,
    targetWeight: 65,
    activity: 1.375,
    goalMode: 'lose_standard'
  });
  // BMR = 10*70 + 6.25*175 - 5*25 + 5 = 700 + 1093.75 - 125 + 5 = 1673.75 -> 1674
  assert.equal(plan.bmr, 1674);
  // TDEE = round(1673.75 * 1.375) = round(2301.40625) = 2301
  assert.equal(plan.tdee, 2301);
  // Target = 2301 - 500 = 1801
  assert.equal(plan.targetDailyCalories, 1801);
  // Protein = round((1801 * 0.30) / 4) = 135
  assert.equal(plan.proteinGoal, 135);
  assert.equal(plan.weeksNeeded, 10);
  assert.equal(plan.direction, 'lose');
});

test('computeOnboardingPlan enforces 1100 kcal minimum floor for female fast loss', () => {
  const plan = computeOnboardingPlan({
    gender: 'female',
    age: 40,
    height: 150,
    weight: 45,
    targetWeight: 42,
    activity: 1.2,
    goalMode: 'lose_fast'
  });
  assert.equal(plan.targetDailyCalories, 1100);
});

test('computeOnboardingPlan handles maintain and gain_lean correctly', () => {
  const maintain = computeOnboardingPlan({
    gender: 'female',
    age: 30,
    height: 162,
    weight: 55,
    targetWeight: 55,
    activity: 1.55,
    goalMode: 'maintain'
  });
  assert.equal(maintain.targetDailyCalories, maintain.tdee);
  assert.equal(maintain.weeksNeeded, 0);
  assert.equal(maintain.direction, 'maintain');

  const gain = computeOnboardingPlan({
    gender: 'male',
    age: 22,
    height: 178,
    weight: 60,
    targetWeight: 66,
    activity: 1.55,
    goalMode: 'gain_lean'
  });
  assert.equal(gain.targetDailyCalories, gain.tdee + 300);
  assert.equal(gain.direction, 'gain');
  assert.equal(gain.weeksNeeded, 20);
});

test('suggestGoalMode recommends matching goal mode from current vs target weight', () => {
  assert.equal(suggestGoalMode(75, 65), 'lose_standard');
  assert.equal(suggestGoalMode(60, 66), 'gain_lean');
  assert.equal(suggestGoalMode(60, 60.2), 'maintain');
  assert.equal(suggestGoalMode(60, 59.8), 'maintain');
});

test('validateStepValue validates age, height, weight, targetWeight bounds', () => {
  assert.equal(validateStepValue('age', 25).ok, true);
  assert.equal(validateStepValue('age', 5).ok, false);
  assert.equal(validateStepValue('age', 150).ok, false);
  assert.equal(validateStepValue('age', '').ok, false);

  assert.equal(validateStepValue('height', 170).ok, true);
  assert.equal(validateStepValue('height', 50).ok, false);
  assert.equal(validateStepValue('height', 280).ok, false);

  assert.equal(validateStepValue('weight', 68.5).ok, true);
  assert.equal(validateStepValue('weight', 15).ok, false);
  assert.equal(validateStepValue('weight', 400).ok, false);

  assert.equal(validateStepValue('targetWeight', 60).ok, true);
  assert.equal(validateStepValue('targetWeight', 0).ok, false);
});

test('shouldShowOnboarding hides for existing owners with data, shows for new or un-onboarded non-owners', () => {
  // Existing owner with cloud data and meals -> never interrupt
  assert.equal(shouldShowOnboarding({
    isOwner: true,
    cloudExists: true,
    hasLocalRecords: true,
    profile: { age: 25, height: 175, weight: 70 }
  }), false);

  // Brand new user (no cloud data, no meals, no onboardingCompleted) -> show
  assert.equal(shouldShowOnboarding({
    isOwner: false,
    cloudExists: false,
    hasLocalRecords: false,
    profile: { age: 25, height: 175, weight: 70 }
  }), true);

  // Non-owner who already completed onboarding -> hide
  assert.equal(shouldShowOnboarding({
    isOwner: false,
    cloudExists: true,
    hasLocalRecords: false,
    profile: { age: 28, height: 160, weight: 54, onboardingCompleted: true }
  }), false);

  // Non-owner whose cloud row exists with default profile (no onboardingCompleted) -> show!
  assert.equal(shouldShowOnboarding({
    isOwner: false,
    cloudExists: true,
    hasLocalRecords: false,
    profile: { age: 25, height: 175, weight: 70 }
  }), true);

  // Explicit onboardingCompleted: false -> show even for owner if reset
  assert.equal(shouldShowOnboarding({
    isOwner: true,
    cloudExists: true,
    hasLocalRecords: true,
    profile: { onboardingCompleted: false }
  }), true);
});
