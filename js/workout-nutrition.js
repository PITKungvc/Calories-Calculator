// PanHoon (ปั้นหุ่น) — Workout ↔ Nutrition Auto-Link
// คำนวณคำแนะนำมื้อหลังเวทจากประวัติการฝึกวันนี้ และสรุป Body Recomp รายสัปดาห์
(function (root) {
  'use strict';

  function shiftDateStr(dateStr, offsetDays) {
    const d = new Date(`${dateStr}T12:00:00`);
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function computeTodayWorkoutNutrition(workouts, todayStr, profile = {}, todayTotals = {}, goal = 2000) {
    const list = Array.isArray(workouts) ? workouts.filter(w => w && w.date === todayStr) : [];
    if (list.length === 0) return null;

    let totalVolume = 0;
    let totalSets = 0;
    let durationSec = 0;
    let estBurnKcal = 0;
    let prCount = 0;
    const names = [];

    for (const w of list) {
      totalVolume += Math.max(0, Number(w.totalVolume) || 0);
      totalSets += Math.max(0, Number(w.totalSets) || 0);
      durationSec += Math.max(0, Number(w.durationSec) || 0);
      estBurnKcal += Math.max(0, Number(w.estBurnKcal) || 0);
      prCount += Math.max(0, Number(w.prCount) || 0);
      if (w.name) names.push(String(w.name).trim());
    }

    const weightKg = Number(profile?.weight) > 0 ? Number(profile.weight) : 70;
    const safeGoal = Number(goal) > 0 ? Number(goal) : 2000;
    const consumedProtein = Math.max(0, Number(todayTotals?.protein) || 0);

    const postProteinG = Math.round(Math.min(35, Math.max(20, weightKg * 0.35)));
    const postCarbsG = Math.round(Math.min(70, Math.max(25, estBurnKcal * 0.14)));
    const netBudgetKcal = Math.round(safeGoal + estBurnKcal);
    const dailyProteinTarget = Math.round((safeGoal * 0.30) / 4);
    const dailyProteinGap = Math.max(0, Math.round(dailyProteinTarget - consumedProtein));

    return {
      sessionCount: list.length,
      names,
      totalVolume: Math.round(totalVolume),
      totalSets: Math.round(totalSets),
      durationMin: Math.max(1, Math.round(durationSec / 60)),
      estBurnKcal: Math.round(estBurnKcal),
      prCount: Math.round(prCount),
      postProteinG,
      postCarbsG,
      netBudgetKcal,
      dailyProteinGap
    };
  }

  function computeWeeklyRecompSummary(workouts, weights, todayStr) {
    const safeWorkouts = Array.isArray(workouts) ? workouts : [];
    const safeWeights = Array.isArray(weights)
      ? weights.filter(w => w && w.date && Number(w.kg) > 0).sort((a, b) => a.date.localeCompare(b.date))
      : [];

    const shortWeekdays = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
    const weekStart = shiftDateStr(todayStr, -6);
    const prevStart = shiftDateStr(todayStr, -13);
    const prevEnd = shiftDateStr(todayStr, -7);

    const dailyMap = {};
    const dailyBars = [];
    for (let i = 6; i >= 0; i--) {
      const dStr = shiftDateStr(todayStr, -i);
      const dObj = new Date(`${dStr}T12:00:00`);
      const entry = {
        date: dStr,
        label: shortWeekdays[dObj.getDay()],
        volume: 0,
        burnKcal: 0,
        sets: 0,
        sessions: 0
      };
      dailyMap[dStr] = entry;
      dailyBars.push(entry);
    }

    let thisWeekSessions = 0;
    let thisWeekVolume = 0;
    let thisWeekBurnKcal = 0;
    let prevWeekVolume = 0;

    for (const w of safeWorkouts) {
      if (!w || !w.date) continue;
      const vol = Math.max(0, Number(w.totalVolume) || 0);
      const burn = Math.max(0, Number(w.estBurnKcal) || 0);
      const sets = Math.max(0, Number(w.totalSets) || 0);
      if (w.date >= weekStart && w.date <= todayStr) {
        thisWeekSessions += 1;
        thisWeekVolume += vol;
        thisWeekBurnKcal += burn;
        if (dailyMap[w.date]) {
          dailyMap[w.date].volume += vol;
          dailyMap[w.date].burnKcal += burn;
          dailyMap[w.date].sets += sets;
          dailyMap[w.date].sessions += 1;
        }
      } else if (w.date >= prevStart && w.date <= prevEnd) {
        prevWeekVolume += vol;
      }
    }

    const volumeDeltaPct = prevWeekVolume > 0
      ? Math.round(((thisWeekVolume - prevWeekVolume) / prevWeekVolume) * 100)
      : null;

    const recentWeights = safeWeights.filter(w => w.date >= prevStart && w.date <= todayStr);
    const weightDeltaKg = recentWeights.length >= 2
      ? Math.round((Number(recentWeights[recentWeights.length - 1].kg) - Number(recentWeights[0].kg)) * 10) / 10
      : null;

    let verdict = 'ยังไม่มีบันทึกการฝึกใน 7 วันล่าสุด — กดปุ่ม "เวท" บนหน้าหลักเพื่อเริ่มติดตาม Volume คู่กับโภชนาการ';
    if (thisWeekSessions > 0) {
      if (volumeDeltaPct !== null && volumeDeltaPct >= 5 && weightDeltaKg !== null && weightDeltaKg <= 0.1) {
        verdict = `Body Recomp ยอดเยี่ยม! Volume เพิ่ม +${volumeDeltaPct}% ขณะที่น้ำหนัก ${weightDeltaKg === 0 ? 'คงที่' : `${weightDeltaKg} kg`} — กล้ามเนื้อแข็งแรงขึ้นและไขมันลดลง`;
      } else if (volumeDeltaPct !== null && volumeDeltaPct >= 5) {
        verdict = `กำลังพัฒนาแข็งแรงขึ้น Volume เพิ่ม +${volumeDeltaPct}% จากสัปดาห์ก่อน รักษาโปรตีนให้ถึงเป้าเพื่อซ่อมแซมกล้ามเนื้อ`;
      } else if (thisWeekSessions >= 3) {
        verdict = `วินัยดีมาก ฝึกครบ ${thisWeekSessions} วันในสัปดาห์นี้ เติมโปรตีนและนอนพักให้เพียงพอเพื่อดัน PR สัปดาห์หน้า`;
      } else {
        verdict = `ฝึกไปแล้ว ${thisWeekSessions} วัน (เผาผลาญเพิ่ม ~${Math.round(thisWeekBurnKcal)} kcal) ลองเพิ่มอีก 1–2 วันเพื่อให้ความต่อเนื่องชัดเจนขึ้น`;
      }
    }

    return {
      thisWeekSessions,
      thisWeekVolume: Math.round(thisWeekVolume),
      thisWeekBurnKcal: Math.round(thisWeekBurnKcal),
      prevWeekVolume: Math.round(prevWeekVolume),
      volumeDeltaPct,
      weightDeltaKg,
      dailyBars,
      verdict
    };
  }

  const api = { computeTodayWorkoutNutrition, computeWeeklyRecompSummary };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonWorkoutNutrition = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
