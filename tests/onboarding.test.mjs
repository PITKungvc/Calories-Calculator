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

test('getGoalOptionsForDirection filters pace choices to match weight direction', () => {
  const { getGoalOptionsForDirection } = require('../js/onboarding.js');
  assert.deepEqual(getGoalOptionsForDirection(80, 70), {
    direction: 'lose',
    allowedModes: ['lose_chill', 'lose_standard', 'lose_fast'],
    recommendedMode: 'lose_standard'
  });
  assert.deepEqual(getGoalOptionsForDirection(60, 68), {
    direction: 'gain',
    allowedModes: ['gain_lean', 'gain_fast'],
    recommendedMode: 'gain_lean'
  });
  assert.deepEqual(getGoalOptionsForDirection(65, 65.2), {
    direction: 'maintain',
    allowedModes: ['maintain', 'lose_chill', 'gain_lean'],
    recommendedMode: 'maintain'
  });
});

test('validateStepValue normalizes comma decimal input', () => {
  const res = validateStepValue('weight', '68,5');
  assert.equal(res.ok, true);
  assert.equal(res.value, 68.5);
});

test('computeOnboardingPlan includes BMI, macros, water target, ETA label, and mismatch guard', () => {
  const now = new Date(2026, 4, 28); // 28 May 2026
  const losePlan = computeOnboardingPlan({
    gender: 'male',
    age: 25,
    height: 175,
    weight: 70,
    targetWeight: 65,
    activity: 1.375,
    goalMode: 'lose_standard'
  }, now);
  // BMI = 70 / (1.75^2) = 22.857 -> 22.9 (สมส่วน)
  assert.equal(losePlan.bmi, 22.9);
  assert.equal(losePlan.bmiStatus, 'สมส่วน');
  // Lose ratios: P 30% / C 45% / F 25% of 1801 kcal
  assert.equal(losePlan.proteinGoal, 135);
  assert.equal(losePlan.carbsGoal, 203);
  assert.equal(losePlan.fatGoal, 50);
  // Water = round((70 * 33) / 100) * 100 = 2300
  assert.equal(losePlan.waterGoalMl, 2300);
  // 10 weeks from 28 May 2026 -> 6 Aug 2026
  assert.equal(losePlan.projectedDateLabel, 'ภายใน 6 ส.ค. 2026');

  const gainPlan = computeOnboardingPlan({
    gender: 'male',
    age: 22,
    height: 178,
    weight: 60,
    targetWeight: 66,
    activity: 1.55,
    goalMode: 'gain_lean'
  }, now);
  // Gain ratios: P 25% / C 50% / F 25%
  assert.equal(gainPlan.proteinGoal, Math.max(50, Math.round((gainPlan.targetDailyCalories * 0.25) / 4)));
  assert.equal(gainPlan.carbsGoal, Math.max(80, Math.round((gainPlan.targetDailyCalories * 0.50) / 4)));
  assert.equal(gainPlan.fatGoal, Math.max(25, Math.round((gainPlan.targetDailyCalories * 0.25) / 9)));

  // Mismatch: wants to lose (80 -> 70) but passed gain_fast
  const mismatchPlan = computeOnboardingPlan({
    gender: 'male',
    age: 25,
    height: 175,
    weight: 80,
    targetWeight: 70,
    activity: 1.375,
    goalMode: 'gain_fast'
  }, now);
  assert.equal(mismatchPlan.weeksNeeded, 0);
  assert.equal(mismatchPlan.projectedDateLabel, '');
  assert.equal(mismatchPlan.projectionText.includes('ต้องการลด'), false);
});

test('isValidAvatarDataUrl accepts compact raster base64 data URLs and rejects unsafe or oversized inputs', () => {
  const { isValidAvatarDataUrl, MAX_AVATAR_DATA_URL_LEN } = require('../js/onboarding.js');
  assert.equal(isValidAvatarDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isValidAvatarDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isValidAvatarDataUrl('data:image/webp;base64,UklGRh4AAABXRUJQ'), true);

  assert.equal(isValidAvatarDataUrl(''), false);
  assert.equal(isValidAvatarDataUrl(null), false);
  assert.equal(isValidAvatarDataUrl(undefined), false);
  assert.equal(isValidAvatarDataUrl('https://example.com/a.jpg'), false);
  assert.equal(isValidAvatarDataUrl('javascript:alert(1)'), false);
  assert.equal(isValidAvatarDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isValidAvatarDataUrl('data:image/jpeg;base64,not valid!'), false);

  const oversized = 'data:image/jpeg;base64,' + 'A'.repeat(MAX_AVATAR_DATA_URL_LEN);
  assert.equal(isValidAvatarDataUrl(oversized), false);
});

