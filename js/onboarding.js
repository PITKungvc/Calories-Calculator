// PanHoon Onboarding: pure calculation, validation, and visibility rules
(function (root) {
  'use strict';

  const GOAL_ADJUSTMENTS = {
    lose_chill: { kcal: -250, weeklyKg: -0.25 },
    lose_standard: { kcal: -500, weeklyKg: -0.5 },
    lose_fast: { kcal: -750, weeklyKg: -0.75 },
    maintain: { kcal: 0, weeklyKg: 0 },
    gain_lean: { kcal: 300, weeklyKg: 0.3 },
    gain_fast: { kcal: 500, weeklyKg: 0.5 }
  };

  const BOUNDS = {
    age: { min: 12, max: 100, label: 'อายุ', unit: 'ปี' },
    height: { min: 100, max: 250, label: 'ส่วนสูง', unit: 'cm' },
    weight: { min: 25, max: 300, label: 'น้ำหนักปัจจุบัน', unit: 'kg' },
    targetWeight: { min: 25, max: 300, label: 'น้ำหนักเป้าหมาย', unit: 'kg' }
  };

  function suggestGoalMode(weight, targetWeight) {
    const w = Number(weight);
    const tw = Number(targetWeight);
    if (!Number.isFinite(w) || !Number.isFinite(tw)) return 'lose_standard';
    const diff = tw - w;
    if (Math.abs(diff) < 0.5) return 'maintain';
    return diff < 0 ? 'lose_standard' : 'gain_lean';
  }

  function validateStepValue(field, rawValue) {
    const rule = BOUNDS[field];
    if (!rule) return { ok: true, value: rawValue };
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return { ok: false, error: `กรุณากรอก${rule.label}` };
    }
    const num = Number(rawValue);
    if (!Number.isFinite(num) || num < rule.min || num > rule.max) {
      return { ok: false, error: `${rule.label}ต้องอยู่ระหว่าง ${rule.min}–${rule.max} ${rule.unit}` };
    }
    return { ok: true, value: num };
  }

  function computeOnboardingPlan(input) {
    const gender = input?.gender === 'female' ? 'female' : 'male';
    const age = Number(input?.age) || 25;
    const height = Number(input?.height) || 170;
    const weight = Number(input?.weight) || 65;
    const targetWeight = Number(input?.targetWeight) || weight;
    const activity = Number(input?.activity) || 1.375;
    const goalMode = GOAL_ADJUSTMENTS[input?.goalMode] ? input.goalMode : 'lose_standard';

    let rawBmr = (10 * weight) + (6.25 * height) - (5 * age);
    rawBmr += gender === 'male' ? 5 : -161;

    const bmr = Math.round(rawBmr);
    const tdee = Math.round(rawBmr * activity);
    const adj = GOAL_ADJUSTMENTS[goalMode];
    const targetDailyCalories = Math.max(1100, Math.round(tdee + adj.kcal));
    const proteinGoal = Math.round((targetDailyCalories * 0.30) / 4);

    const weightDiff = Math.abs(weight - targetWeight);
    const direction = weightDiff < 0.1 || adj.weeklyKg === 0
      ? 'maintain'
      : (weight > targetWeight ? 'lose' : 'gain');
    const weeksNeeded = (direction === 'maintain' || adj.weeklyKg === 0)
      ? 0
      : Math.ceil(weightDiff / Math.abs(adj.weeklyKg));
    const monthsNeeded = weeksNeeded > 0 ? (weeksNeeded / 4).toFixed(1) : '0';

    let projectionText = '';
    if (weightDiff < 0.1 || adj.weeklyKg === 0) {
      projectionText = goalMode === 'maintain'
        ? 'เน้นรักษาน้ำหนักให้คงที่และสุขภาพดี'
        : 'น้ำหนักปัจจุบันตรงกับเป้าหมายแล้ว';
    } else {
      projectionText = `ต้องการ${direction === 'lose' ? 'ลด' : 'เพิ่ม'} ${weightDiff.toFixed(1)} kg → คาดว่าจะใช้เวลาประมาณ ${weeksNeeded} สัปดาห์ (~${monthsNeeded} เดือน)`;
    }

    return {
      gender,
      age,
      height,
      weight,
      targetWeight,
      activity,
      goalMode,
      bmr,
      tdee,
      targetDailyCalories,
      proteinGoal,
      weightDiff: Number(weightDiff.toFixed(1)),
      direction,
      weeksNeeded,
      monthsNeeded,
      projectionText
    };
  }

  function shouldShowOnboarding({ isOwner, cloudExists, hasLocalRecords, profile }) {
    if (profile && profile.onboardingCompleted === true) return false;
    if (profile && profile.onboardingCompleted === false) return true;
    if (!cloudExists && !hasLocalRecords) return true;
    if (!isOwner) return true;
    return false;
  }

  const api = {
    GOAL_ADJUSTMENTS,
    BOUNDS,
    suggestGoalMode,
    validateStepValue,
    computeOnboardingPlan,
    shouldShowOnboarding
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonOnboarding = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
