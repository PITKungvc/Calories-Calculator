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
    height: { min: 100, max: 250, label: 'ส่วนสูง', unit: 'ซม.' },
    weight: { min: 25, max: 300, label: 'น้ำหนักปัจจุบัน', unit: 'กก.' },
    targetWeight: { min: 25, max: 300, label: 'น้ำหนักเป้าหมาย', unit: 'กก.' }
  };

  const THAI_SHORT_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  function getGoalOptionsForDirection(weight, targetWeight) {
    const w = Number(weight);
    const tw = Number(targetWeight);
    if (!Number.isFinite(w) || !Number.isFinite(tw)) {
      return {
        direction: 'lose',
        allowedModes: ['lose_chill', 'lose_standard', 'lose_fast'],
        recommendedMode: 'lose_standard'
      };
    }
    const diff = tw - w;
    if (Math.abs(diff) < 0.5) {
      return {
        direction: 'maintain',
        allowedModes: ['maintain', 'lose_chill', 'gain_lean'],
        recommendedMode: 'maintain'
      };
    }
    if (diff < 0) {
      return {
        direction: 'lose',
        allowedModes: ['lose_chill', 'lose_standard', 'lose_fast'],
        recommendedMode: 'lose_standard'
      };
    }
    return {
      direction: 'gain',
      allowedModes: ['gain_lean', 'gain_fast'],
      recommendedMode: 'gain_lean'
    };
  }

  function suggestGoalMode(weight, targetWeight) {
    return getGoalOptionsForDirection(weight, targetWeight).recommendedMode;
  }

  function validateStepValue(field, rawValue) {
    const rule = BOUNDS[field];
    if (!rule) return { ok: true, value: rawValue };
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return { ok: false, error: `กรุณากรอก${rule.label}` };
    }
    const normalized = String(rawValue).trim().replace(',', '.');
    if (normalized === '') {
      return { ok: false, error: `กรุณากรอก${rule.label}` };
    }
    const num = Number(normalized);
    if (!Number.isFinite(num) || num < rule.min || num > rule.max) {
      return { ok: false, error: `${rule.label}ต้องอยู่ระหว่าง ${rule.min}–${rule.max} ${rule.unit}` };
    }
    return { ok: true, value: num };
  }

  function computeOnboardingPlan(input, now) {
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

    // สัดส่วนสารอาหารให้ตรงกับ getMacroTargets ในแอปหลัก
    const isLose = goalMode.startsWith('lose');
    const pRatio = isLose ? 0.30 : 0.25;
    const cRatio = isLose ? 0.45 : 0.50;
    const fRatio = 0.25;
    const proteinGoal = Math.max(50, Math.round((targetDailyCalories * pRatio) / 4));
    const carbsGoal = Math.max(80, Math.round((targetDailyCalories * cRatio) / 4));
    const fatGoal = Math.max(25, Math.round((targetDailyCalories * fRatio) / 9));

    // BMI (เกณฑ์เอเชีย) และเป้าน้ำดื่มต่อวัน
    const bmi = Number((weight / ((height / 100) * (height / 100))).toFixed(1));
    const bmiStatus = bmi < 18.5 ? 'น้ำหนักน้อย' : bmi < 23 ? 'สมส่วน' : bmi < 25 ? 'ท้วม' : 'เกินเกณฑ์';
    const waterGoalMl = weight >= 30 && weight <= 250 ? Math.round((weight * 33) / 100) * 100 : 2000;

    const weightDiff = Math.abs(weight - targetWeight);
    const wantLose = weight > targetWeight;
    const mismatch = weightDiff >= 0.1 && adj.weeklyKg !== 0 &&
      ((wantLose && adj.weeklyKg > 0) || (!wantLose && adj.weeklyKg < 0));

    let direction = 'maintain';
    let weeksNeeded = 0;
    let monthsNeeded = '0';
    let projectedDateLabel = '';
    let projectionText = '';

    if (mismatch) {
      projectionText = 'แผนแคลอรี่ที่เลือกสวนทางกับน้ำหนักเป้าหมาย — ปรับได้ตลอดในหน้าตั้งค่า';
    } else if (weightDiff < 0.1 || adj.weeklyKg === 0) {
      projectionText = goalMode === 'maintain'
        ? 'เน้นรักษาน้ำหนักให้คงที่และสุขภาพดี'
        : 'น้ำหนักปัจจุบันตรงกับเป้าหมายแล้ว';
    } else {
      direction = wantLose ? 'lose' : 'gain';
      weeksNeeded = Math.ceil(weightDiff / Math.abs(adj.weeklyKg));
      monthsNeeded = (weeksNeeded / 4).toFixed(1);
      const baseDate = now instanceof Date && !Number.isNaN(now.getTime()) ? new Date(now.getTime()) : new Date();
      baseDate.setDate(baseDate.getDate() + weeksNeeded * 7);
      projectedDateLabel = `ภายใน ${baseDate.getDate()} ${THAI_SHORT_MONTHS[baseDate.getMonth()]} ${baseDate.getFullYear()}`;
      projectionText = `ต้องการ${direction === 'lose' ? 'ลด' : 'เพิ่ม'} ${weightDiff.toFixed(1)} กก. (~${weeksNeeded} สัปดาห์)`;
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
      carbsGoal,
      fatGoal,
      bmi,
      bmiStatus,
      waterGoalMl,
      weightDiff: Number(weightDiff.toFixed(1)),
      direction,
      weeksNeeded,
      monthsNeeded,
      projectedDateLabel,
      projectionText
    };
  }

  const MAX_AVATAR_DATA_URL_LEN = 200000;
  const AVATAR_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

  function isValidAvatarDataUrl(val) {
    return typeof val === 'string' && val.length > 0 && val.length <= MAX_AVATAR_DATA_URL_LEN && AVATAR_DATA_URL_RE.test(val);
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
    MAX_AVATAR_DATA_URL_LEN,
    isValidAvatarDataUrl,
    getGoalOptionsForDirection,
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
