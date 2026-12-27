// Adaptive TDEE (Expenditure Algorithm) + EWMA Trend Weight + Weekly Check-in
// ทำงานฝั่ง Client ล้วน (Browser global `window.AdaptiveTDEE` & Node `module.exports`)
(function (root) {
  'use strict';

  const KCAL_PER_KG = 7700;
  const ALPHA_WEIGHT = 0.15;
  const BETA_TDEE = 0.10;

  function parseDateUTC(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return Date.UTC(parts[0], parts[1] - 1, parts[2]);
  }

  function formatDateUTC(ms) {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function goalOffsetFromMode(goalMode) {
    const mode = String(goalMode || 'maintain');
    if (mode === 'lose_chill') return -250;
    if (mode === 'lose_standard') return -500;
    if (mode === 'lose_fast' || mode === 'lose_aggressive') return -750;
    if (mode === 'maintain') return 0;
    if (mode === 'gain_lean') return 300;
    if (mode === 'gain_fast') return 500;
    if (mode.startsWith('lose')) return -500;
    if (mode.startsWith('gain')) return 300;
    return 0;
  }

  function normalizeGoalSource(raw) {
    if (raw === 'adaptive') return 'adaptive';
    if (raw === 'manual') return 'manual';
    return 'formula';
  }

  function shouldFormulaAutoUpdateGoal(config) {
    return !Number(config && config.goal) || normalizeGoalSource(config && config.goalSource) === 'formula';
  }

  function resolveActiveTdee(config, profile) {
    const source = normalizeGoalSource(config && config.goalSource);
    const adaptiveVal = Number(config && config.adaptiveTdee);
    if (source === 'adaptive' && adaptiveVal >= 1000) {
      return {
        tdee: Math.round(adaptiveVal),
        source: 'adaptive',
        isAdaptive: true,
        subLabel: 'Adaptive'
      };
    }
    const staticVal = Number(profile && profile.tdee);
    if (staticVal >= 1000) {
      return {
        tdee: Math.round(staticVal),
        source,
        isAdaptive: false,
        subLabel: 'kcal / วัน'
      };
    }
    return {
      tdee: null,
      source,
      isAdaptive: false,
      subLabel: 'kcal / วัน'
    };
  }

  /**
   * คำนวณ EWMA Trend Weight, Adaptive TDEE และ Weekly Check-in
   * @param {Array<{date:string, kg:number}>} weights
   * @param {Array<{date:string, calories:number}>} meals
   * @param {{staticTdee?:number, currentGoal?:number, goalMode?:string}} opts
   */
  function computeAdaptiveTDEE(weights, meals, opts) {
    const options = opts || {};
    const staticTdee = Math.max(1100, Number(options.staticTdee) || Number(options.currentGoal) || 2000);
    const currentGoal = Math.max(1100, Number(options.currentGoal) || staticTdee);
    const goalOffset = goalOffsetFromMode(options.goalMode);

    // 1. Clean & sort weights ascending (keep latest per date)
    const weightMap = new Map();
    (Array.isArray(weights) ? weights : []).forEach((w) => {
      const kg = Number(w && w.kg);
      const ms = parseDateUTC(w && w.date);
      if (ms !== null && kg >= 20 && kg <= 300) {
        weightMap.set(w.date, { date: w.date, ms, kg });
      }
    });
    const sortedWeights = Array.from(weightMap.values()).sort((a, b) => a.ms - b.ms);

    // 2. Aggregate daily calories
    const calMap = new Map();
    (Array.isArray(meals) ? meals : []).forEach((m) => {
      if (!m || !m.date) return;
      const cal = Number(m.calories) || 0;
      if (cal > 0) calMap.set(m.date, (calMap.get(m.date) || 0) + cal);
    });

    if (sortedWeights.length === 0) {
      const profileKg = Number(options.profileWeight);
      const hasProfileKg = profileKg >= 20 && profileKg <= 300;
      const calEntries = Array.from(calMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-7)
        .map((e) => e[1])
        .filter((v) => v >= 400);
      const avgIntake7d = calEntries.length
        ? Math.round(calEntries.reduce((a, b) => a + b, 0) / calEntries.length)
        : 0;
      return {
        ready: false,
        reason: 'no_weights',
        weightDays: 0,
        loggedCalDays: calMap.size,
        latestScaleKg: null,
        latestTrendKg: hasProfileKg ? profileKg : null,
        trendDelta7d: null,
        adaptiveTdee: staticTdee,
        recommendedGoal: currentGoal,
        deltaFromCurrent: 0,
        avgIntake7d,
        confidence: 'none',
        series: []
      };
    }

    // 3. Build daily interpolated series over recent 45 days max (ending at latest weight date)
    const dayMs = 86400000;
    const endMs = sortedWeights[sortedWeights.length - 1].ms;
    const startMs = Math.max(sortedWeights[0].ms, endMs - 45 * dayMs);
    const windowWeights = sortedWeights.filter((w) => w.ms >= startMs);

    const series = [];
    let trend = windowWeights[0].kg;
    let wIdx = 0;

    for (let ms = windowWeights[0].ms; ms <= endMs; ms += dayMs) {
      const dateStr = formatDateUTC(ms);
      while (wIdx + 1 < windowWeights.length && windowWeights[wIdx + 1].ms <= ms) {
        wIdx++;
      }
      const prevW = windowWeights[wIdx];
      const nextW = windowWeights[wIdx + 1];
      let effectiveKg = prevW.kg;
      let isMeasured = prevW.ms === ms;

      if (!isMeasured && nextW && nextW.ms > prevW.ms) {
        const ratio = (ms - prevW.ms) / (nextW.ms - prevW.ms);
        effectiveKg = prevW.kg + (nextW.kg - prevW.kg) * ratio;
      }

      trend = series.length === 0
        ? effectiveKg
        : (ALPHA_WEIGHT * effectiveKg) + ((1 - ALPHA_WEIGHT) * trend);

      const intake = calMap.get(dateStr) || 0;
      series.push({
        date: dateStr,
        scale: isMeasured ? prevW.kg : null,
        trend: Math.round(trend * 100) / 100,
        intake: Math.round(intake)
      });
    }

    const latest = series[series.length - 1];
    const idx7 = Math.max(0, series.length - 8);
    const trendDelta7d = series.length >= 2
      ? Math.round((latest.trend - series[idx7].trend) * 100) / 100
      : 0;

    // 4. Compute rolling smoothed Adaptive TDEE
    let adaptive = staticTdee;
    let validCalDays = 0;
    const minClamp = staticTdee * 0.55;
    const maxClamp = staticTdee * 1.55;

    for (let i = 1; i < series.length; i++) {
      const intake = series[i].intake;
      if (intake < 400) continue; // skip unlogged / partial days
      validCalDays++;
      const deltaW = series[i].trend - series[i - 1].trend;
      const rawTdee = intake - (deltaW * KCAL_PER_KG);
      const clamped = Math.max(minClamp, Math.min(maxClamp, rawTdee));
      adaptive = (BETA_TDEE * clamped) + ((1 - BETA_TDEE) * adaptive);
    }

    const last7Intakes = series.slice(-7).map((s) => s.intake).filter((v) => v >= 400);
    const avgIntake7d = last7Intakes.length
      ? Math.round(last7Intakes.reduce((a, b) => a + b, 0) / last7Intakes.length)
      : 0;

    const spanDays = Math.round((endMs - windowWeights[0].ms) / dayMs);
    const ready = windowWeights.length >= 5 && spanDays >= 6 && validCalDays >= 5;
    const roundedTdee = Math.round(adaptive / 10) * 10;
    const recommendedGoal = Math.max(1100, Math.round((roundedTdee + goalOffset) / 10) * 10);
    const confidence = !ready ? 'low' : (windowWeights.length >= 14 && validCalDays >= 14 ? 'high' : 'medium');

    return {
      ready,
      reason: ready ? 'ok' : 'need_more_data',
      weightDays: windowWeights.length,
      loggedCalDays: validCalDays,
      spanDays,
      latestScaleKg: sortedWeights[sortedWeights.length - 1].kg,
      latestTrendKg: latest.trend,
      trendDelta7d,
      adaptiveTdee: ready ? roundedTdee : staticTdee,
      recommendedGoal: ready ? recommendedGoal : currentGoal,
      deltaFromCurrent: ready ? recommendedGoal - currentGoal : 0,
      avgIntake7d,
      confidence,
      series
    };
  }

  const api = {
    computeAdaptiveTDEE,
    goalOffsetFromMode,
    normalizeGoalSource,
    shouldFormulaAutoUpdateGoal,
    resolveActiveTdee
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AdaptiveTDEE = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
