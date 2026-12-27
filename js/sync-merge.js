// PanHoon Cloud Sync Conflict Merger (pure client-side helper)
// ป้องกันเครื่องที่มีข้อมูลเก่ากว่าแต่ติดธง dirty เขียนทับข้อมูลใหม่บน Cloud
(function (root) {
  'use strict';

  function safeParse(raw, fallback) {
    if (typeof raw !== 'string') return fallback;
    try {
      const v = JSON.parse(raw);
      return v !== null && v !== undefined ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function mergeArrayByKey(cloudRaw, localRaw, keyFn, sortFn) {
    const cloudArr = safeParse(cloudRaw, []);
    const localArr = safeParse(localRaw, []);
    if (!Array.isArray(cloudArr) && !Array.isArray(localArr)) return { value: localRaw ?? cloudRaw, added: 0 };

    const cList = Array.isArray(cloudArr) ? cloudArr : [];
    const lList = Array.isArray(localArr) ? localArr : [];
    const seen = new Set();
    const out = [];

    // Local items first (local edits win on same key)
    for (const item of lList) {
      if (!item || typeof item !== 'object') continue;
      const k = keyFn(item);
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }

    let added = 0;
    for (const item of cList) {
      if (!item || typeof item !== 'object') continue;
      const k = keyFn(item);
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(item);
        added++;
      }
    }

    if (typeof sortFn === 'function') out.sort(sortFn);
    return { value: JSON.stringify(out), added };
  }

  function mergeWaterMap(cloudRaw, localRaw) {
    const cObj = safeParse(cloudRaw, {});
    const lObj = safeParse(localRaw, {});
    if (!cObj || typeof cObj !== 'object' || Array.isArray(cObj)) return { value: localRaw ?? cloudRaw, added: 0 };
    const merged = { ...(lObj && typeof lObj === 'object' && !Array.isArray(lObj) ? lObj : {}) };
    let added = 0;
    for (const [date, val] of Object.entries(cObj)) {
      const cv = Number(val) || 0;
      const lv = Number(merged[date]) || 0;
      if (cv > lv) {
        merged[date] = cv;
        added++;
      }
    }
    return { value: JSON.stringify(merged), added };
  }

  /**
   * รวมข้อมูล Cloud + Local เมื่อทั้งสองฝั่งมีการเปลี่ยนแปลงพร้อมกัน
   * @param {Record<string, string>} cloudData
   * @param {Record<string, string>} localData
   * @param {string[]} allowedKeys
   * @returns {{ data: Record<string, string>, addedFromCloud: boolean }}
   */
  function mergeCloudAndLocal(cloudData, localData, allowedKeys) {
    const c = cloudData && typeof cloudData === 'object' ? cloudData : {};
    const l = localData && typeof localData === 'object' ? localData : {};
    const keys = Array.isArray(allowedKeys) && allowedKeys.length
      ? allowedKeys
      : Array.from(new Set([...Object.keys(c), ...Object.keys(l)]));

    const out = {};
    let totalAdded = 0;

    for (const k of keys) {
      const cv = c[k];
      const lv = l[k];
      if (cv === undefined && lv === undefined) continue;
      if (cv === undefined) { out[k] = lv; continue; }
      if (lv === undefined) { out[k] = cv; totalAdded++; continue; }

      if (k === 'calsnap_v1_meals') {
        const m = mergeArrayByKey(cv, lv, x => String(x.id || ''), (a, b) => Number(b.id || 0) - Number(a.id || 0));
        out[k] = m.value;
        totalAdded += m.added;
      } else if (k === 'calsnap_v1_weights' || k === 'calsnap_v1_waist') {
        const m = mergeArrayByKey(cv, lv, x => String(x.date || ''), (a, b) => String(a.date || '').localeCompare(String(b.date || '')));
        out[k] = m.value;
        totalAdded += m.added;
      } else if (k === 'calsnap_v1_workouts' || k === 'calsnap_v1_routines' || k === 'calsnap_v1_custom_exercises' || k === 'calsnap_v1_combos') {
        const m = mergeArrayByKey(cv, lv, x => String(x.id || ''));
        out[k] = m.value;
        totalAdded += m.added;
      } else if (k === 'calsnap_v1_water') {
        const m = mergeWaterMap(cv, lv);
        out[k] = m.value;
        totalAdded += m.added;
      } else {
        // config, profile, calorie_bank, ai_threads: คงค่า local ที่ผู้ใช้เพิ่งแก้ไว้
        out[k] = lv;
      }
    }

    return { data: out, addedFromCloud: totalAdded > 0 };
  }

  const api = { mergeCloudAndLocal };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonSyncMerge = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
