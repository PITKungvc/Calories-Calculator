// PanHoon (ปั้นหุ่น) — Private Progress Photos (IndexedDB Local-Only) & Waist Tracker
// รูปพัฒนาการจะเก็บใน IndexedDB ของเครื่องนี้เท่านั้น ไม่ส่งขึ้น localStorage หรือ Supabase Cloud
(function (root) {
  'use strict';

  const DB_NAME = 'panhoon_private_photos';
  const DB_VERSION = 1;
  const STORE_NAME = 'photos';
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function upsertWaistEntry(list, entry) {
    const safeList = Array.isArray(list) ? list.filter(x => x && DATE_RE.test(String(x.date || '')) && Number.isFinite(Number(x.cm))) : [];
    const date = String(entry?.date || '').trim();
    const cmRaw = Number(entry?.cm);
    if (!DATE_RE.test(date) || !Number.isFinite(cmRaw) || cmRaw < 40 || cmRaw > 200) {
      throw new Error('กรุณากรอกวันที่และรอบเอวระหว่าง 40–200 ซม.');
    }
    const cm = Math.round(cmRaw * 10) / 10;
    const filtered = safeList.filter(x => x.date !== date).map(x => ({ date: x.date, cm: Math.round(Number(x.cm) * 10) / 10 }));
    filtered.push({ date, cm });
    return filtered.sort((a, b) => a.date.localeCompare(b.date));
  }

  function removeWaistEntry(list, date) {
    if (!Array.isArray(list)) return [];
    return list.filter(x => x && x.date !== date);
  }

  function summarizeWaist(list) {
    const sorted = (Array.isArray(list) ? list : [])
      .filter(x => x && DATE_RE.test(String(x.date || '')) && Number(x.cm) >= 40 && Number(x.cm) <= 200)
      .map(x => ({ date: x.date, cm: Math.round(Number(x.cm) * 10) / 10 }))
      .sort((a, b) => a.date.localeCompare(b.date));

    if (sorted.length === 0) {
      return { count: 0, latest: null, first: null, deltaCm: null, minCm: null, maxCm: null };
    }
    const first = sorted[0];
    const latest = sorted[sorted.length - 1];
    const cms = sorted.map(x => x.cm);
    return {
      count: sorted.length,
      latest,
      first,
      deltaCm: sorted.length >= 2 ? Math.round((latest.cm - first.cm) * 10) / 10 : null,
      minCm: Math.min(...cms),
      maxCm: Math.max(...cms)
    };
  }

  function sortProgressPhotos(photos) {
    if (!Array.isArray(photos)) return [];
    return [...photos].sort((a, b) => {
      const dc = String(a?.date || '').localeCompare(String(b?.date || ''));
      if (dc !== 0) return dc;
      return (Number(a?.createdAt) || 0) - (Number(b?.createdAt) || 0);
    });
  }

  function filterPhotosForOwner(photos, ownerKey) {
    const key = String(ownerKey || '').trim();
    if (!key || !Array.isArray(photos)) return [];
    return sortProgressPhotos(
      photos.filter(p => {
        if (!p || typeof p !== 'object') return false;
        const pOwner = String(p.ownerKey || '').trim();
        // รูปเก่าที่บันทึกก่อนมี ownerKey ให้ถือเป็นของเจ้าของเครื่องเดิม ('owner') เท่านั้น
        return pOwner ? pOwner === key : key === 'owner';
      })
    );
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('เบราว์เซอร์นี้ไม่รองรับการจัดเก็บรูปในเครื่อง (IndexedDB)'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('เปิดฐานข้อมูลรูปภาพไม่สำเร็จ'));
    });
  }

  async function listPhotos(ownerKey) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = req.result || [];
        resolve(ownerKey !== undefined ? filterPhotosForOwner(all, ownerKey) : sortProgressPhotos(all));
      };
      req.onerror = () => reject(req.error || new Error('อ่านรูปภาพไม่สำเร็จ'));
    });
  }

  async function savePhoto(record) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error || new Error('บันทึกรูปภาพไม่สำเร็จ'));
    });
  }

  async function deletePhoto(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('ลบรูปภาพไม่สำเร็จ'));
    });
  }

  async function clearPhotosForOwner(ownerKey) {
    const key = String(ownerKey || '').trim();
    if (!key) return 0;
    const owned = await listPhotos(key);
    if (!owned.length) return 0;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      owned.forEach(p => store.delete(p.id));
      tx.oncomplete = () => resolve(owned.length);
      tx.onerror = () => reject(tx.error || new Error('ล้างรูปภาพไม่สำเร็จ'));
    });
  }

  const THAI_SHORT_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const WEEKLY_RATE_BY_MODE = {
    lose_chill: 0.25,
    lose_standard: 0.5,
    lose_fast: 0.75,
    maintain: 0.5,
    gain_lean: 0.3,
    gain_fast: 0.5
  };

  function computeWeightGoalSummary(weights, profile, now) {
    const sorted = (Array.isArray(weights) ? weights : [])
      .filter(w => w && DATE_RE.test(String(w.date || '')) && Number(w.kg) >= 20 && Number(w.kg) <= 300)
      .map(w => ({ date: String(w.date), kg: Math.round(Number(w.kg) * 10) / 10 }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const profWeight = Number(profile?.weight);
    const currentKg = sorted.length
      ? sorted[sorted.length - 1].kg
      : (Number.isFinite(profWeight) && profWeight >= 20 && profWeight <= 300 ? Math.round(profWeight * 10) / 10 : null);

    const deltaKg = sorted.length >= 2
      ? Math.round((sorted[sorted.length - 1].kg - sorted[0].kg) * 10) / 10
      : null;

    const rawTarget = Number(profile?.targetWeight);
    const targetKg = Number.isFinite(rawTarget) && rawTarget >= 20 && rawTarget <= 300
      ? Math.round(rawTarget * 10) / 10
      : null;

    if (currentKg === null || targetKg === null) {
      return { currentKg, deltaKg, targetKg, weeksNeeded: null, projectedDateLabel: '' };
    }

    const diff = Math.abs(currentKg - targetKg);
    if (diff < 0.1) {
      return { currentKg, deltaKg, targetKg, weeksNeeded: 0, projectedDateLabel: 'ถึงเป้าหมายแล้ว' };
    }

    const weeklyRate = WEEKLY_RATE_BY_MODE[profile?.goalMode] || 0.5;
    const weeksNeeded = Math.ceil(diff / weeklyRate);
    const baseDate = now instanceof Date && !Number.isNaN(now.getTime()) ? new Date(now.getTime()) : new Date();
    baseDate.setDate(baseDate.getDate() + weeksNeeded * 7);
    const projectedDateLabel = `ภายใน ${baseDate.getDate()} ${THAI_SHORT_MONTHS[baseDate.getMonth()]} ${baseDate.getFullYear()}`;

    return { currentKg, deltaKg, targetKg, weeksNeeded, projectedDateLabel };
  }

  function getLatestPhotosByPose(photos) {
    const sorted = sortProgressPhotos(photos);
    const out = {
      front: { latest: null, count: 0 },
      side: { latest: null, count: 0 },
      back: { latest: null, count: 0 }
    };
    sorted.forEach(p => {
      const pose = p?.pose === 'side' || p?.pose === 'back' ? p.pose : 'front';
      out[pose].count += 1;
      out[pose].latest = p;
    });
    return out;
  }

  const api = {
    upsertWaistEntry,
    removeWaistEntry,
    summarizeWaist,
    sortProgressPhotos,
    filterPhotosForOwner,
    computeWeightGoalSummary,
    getLatestPhotosByPose,
    listPhotos,
    savePhoto,
    deletePhoto,
    clearPhotosForOwner
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonBodyProgress = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
