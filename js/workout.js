// PanHoon (ปั้นหุ่น) — Built-in Workout Tracker (Hevy-grade Phase 2 Set A)
// รองรับ Routine, จด kg x reps, Set Types (W/1..N/D/F), 1-Tap Previous Fill, Swap ท่า,
// โน้ตจำเครื่องต่อท่า, Tracking Modes (Weight/Bodyweight/Duration/Cardio), Plate Calculator,
// Rest Timer + Native iOS Notification, PR Detection (ตัด Warmup ออก) และ Supabase Sync
(function (root) {
  'use strict';

  const KEY_WORKOUTS = 'calsnap_v1_workouts';
  const KEY_ROUTINES = 'calsnap_v1_routines';
  const KEY_CUSTOM_EX = 'calsnap_v1_custom_exercises';
  const KEY_ACTIVE = 'calsnap_v1_active_workout';
  const KEY_REST_DEFAULT = 'calsnap_v1_rest_sec';
  const KEY_EX_NOTES = 'calsnap_v1_exercise_notes';

  const SET_TYPE_ORDER = ['normal', 'warmup', 'dropset', 'failure'];
  const PLATE_SIZES_KG = [20, 15, 10, 5, 2.5, 1.25];

  let elapsedInterval = null;
  let restInterval = null;
  let demoAnimInterval = null;
  let restEndAt = 0;
  let pickerMode = 'active'; // 'active' | 'routine' | 'swap'
  let swapTargetIdx = -1;
  let pickerMuscle = 'all';
  let editingRoutine = null;
  let expandedCueIds = {};
  let expandedNoteIds = {};
  let plateCalcState = { exIdx: -1, setIdx: -1, targetKg: 60, barKg: 20 };

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ensureDemoAnimator() {
    if (demoAnimInterval) return;
    demoAnimInterval = setInterval(() => {
      const imgs = document.querySelectorAll('img.panhoon-ex-demo');
      if (!imgs.length) return;
      imgs.forEach((img) => {
        const next = img.dataset.demoFrame === '0' ? '1' : '0';
        img.dataset.demoFrame = next;
        img.src = next === '1' ? img.dataset.demoEnd : img.dataset.demoStart;
      });
    }, 950);
  }

  function getLib() {
    return root.PanHoonExercises || { MUSCLE_GROUPS: [], EXERCISES: [], DEFAULT_ROUTINES: [] };
  }

  function todayStr() {
    if (typeof root.getLocalDateString === 'function') return root.getLocalDateString();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function toast(msg) {
    if (typeof root.showToast === 'function') root.showToast(msg);
  }

  async function askConfirm(message, opts) {
    if (typeof root.panhoonConfirm === 'function') {
      return !!(await root.panhoonConfirm(message, opts));
    }
    return false;
  }

  function loadJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v !== null && v !== undefined ? v : fallback;
    } catch (e) { return fallback; }
  }

  function loadWorkouts() {
    const arr = loadJSON(KEY_WORKOUTS, []);
    return Array.isArray(arr) ? arr : [];
  }

  function saveWorkouts(arr) {
    localStorage.setItem(KEY_WORKOUTS, JSON.stringify(arr));
  }

  function loadRoutines() {
    const saved = loadJSON(KEY_ROUTINES, null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    const defaults = getLib().DEFAULT_ROUTINES;
    return JSON.parse(JSON.stringify(defaults));
  }

  function saveRoutines(arr) {
    localStorage.setItem(KEY_ROUTINES, JSON.stringify(arr));
  }

  function loadCustomExercises() {
    const arr = loadJSON(KEY_CUSTOM_EX, []);
    return Array.isArray(arr) ? arr : [];
  }

  function getAllExercises() {
    return [...loadCustomExercises(), ...getLib().EXERCISES];
  }

  function loadExerciseNotes() {
    const obj = loadJSON(KEY_EX_NOTES, {});
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  }

  function getExerciseNote(exId) {
    if (!exId) return '';
    return String(loadExerciseNotes()[exId] || '');
  }

  function setExerciseNote(exId, text) {
    if (!exId) return;
    const notes = loadExerciseNotes();
    const cleaned = String(text || '');
    if (cleaned.trim()) notes[exId] = cleaned;
    else delete notes[exId];
    localStorage.setItem(KEY_EX_NOTES, JSON.stringify(notes));
  }

  function toggleNote(exId) {
    expandedNoteIds[exId] = !expandedNoteIds[exId];
    renderWorkoutView();
  }

  function loadActive() {
    return loadJSON(KEY_ACTIVE, null);
  }

  function saveActive(session) {
    if (!session) localStorage.removeItem(KEY_ACTIVE);
    else localStorage.setItem(KEY_ACTIVE, JSON.stringify(session));
  }

  function getDefaultRestSec() {
    const v = Number(localStorage.getItem(KEY_REST_DEFAULT));
    return v >= 15 && v <= 600 ? v : 90;
  }

  function setDefaultRestSec(sec) {
    localStorage.setItem(KEY_REST_DEFAULT, String(sec));
  }

  // Pure helper: แยกโหมดบันทึกตามประเภทท่า
  function getTrackingMode(ex) {
    if (!ex || typeof ex !== 'object') return 'weight_reps';
    if (ex.id === 'plank' || /วินาที/.test(String(ex.name || '') + ' ' + String(ex.th || ''))) {
      return 'duration_sec';
    }
    if (ex.muscle === 'cardio') return 'cardio_min';
    if (ex.eq === 'Bodyweight') return 'bodyweight_reps';
    return 'weight_reps';
  }

  function resolveFullExercise(ex) {
    if (!ex) return null;
    return getAllExercises().find((e) => e.id === ex.id) || ex;
  }

  function getTrackingModeFor(ex) {
    const full = resolveFullExercise(ex);
    return getTrackingMode(full || ex);
  }

  // Pure helpers: Set Type (normal / warmup / dropset / failure)
  function cycleSetType(cur) {
    const idx = SET_TYPE_ORDER.indexOf(cur || 'normal');
    return SET_TYPE_ORDER[(idx + 1) % SET_TYPE_ORDER.length];
  }

  function formatSetBadge(type, workingNum) {
    if (type === 'warmup') return 'W';
    if (type === 'dropset') return 'D';
    if (type === 'failure') return 'F';
    return String(Math.max(1, Number(workingNum) || 1));
  }

  function setBadgeClass(type) {
    if (type === 'warmup') return 'bg-amber-500/20 border border-amber-500/40 text-amber-300';
    if (type === 'dropset') return 'bg-violet-500/20 border border-violet-500/40 text-violet-300';
    if (type === 'failure') return 'bg-rose-500/20 border border-rose-500/40 text-rose-300';
    return 'bg-zinc-950 border border-zinc-800 text-slate-300';
  }

  function setTypeTitle(type) {
    if (type === 'warmup') return 'วอร์มอัพ (ไม่นับ PR)';
    if (type === 'dropset') return 'ดรอปเซต';
    if (type === 'failure') return 'หมดแรง (Failure)';
    return 'เซตปกติ (แตะเปลี่ยน W/D/F)';
  }

  // Pure helper: คำนวณแผ่นเหล็กบาร์เบลต่อข้าง (Olympic plates)
  function calcBarbellPlates(targetKg, barKg = 20) {
    const bar = Math.max(0, Number(barKg) || 20);
    const target = Math.max(0, Number(targetKg) || 0);
    if (target <= bar) {
      return {
        targetKg: target,
        barKg: bar,
        perSideKg: 0,
        plates: [],
        achievedKg: bar,
        remainderKg: 0
      };
    }
    const perSideRaw = (target - bar) / 2;
    let remaining = Math.round(perSideRaw * 1000) / 1000;
    const plates = [];
    for (const size of PLATE_SIZES_KG) {
      if (remaining + 1e-6 >= size) {
        const count = Math.floor((remaining + 1e-6) / size);
        if (count > 0) {
          plates.push({ kg: size, count });
          remaining = Math.round((remaining - size * count) * 1000) / 1000;
        }
      }
    }
    const achievedSide = plates.reduce((s, p) => s + p.kg * p.count, 0);
    const achievedKg = Math.round((bar + achievedSide * 2) * 100) / 100;
    const remainderKg = Math.round(Math.max(0, target - achievedKg) * 100) / 100;
    return {
      targetKg: target,
      barKg: bar,
      perSideKg: Math.round(perSideRaw * 100) / 100,
      plates,
      achievedKg,
      remainderKg
    };
  }

  function formatPrevText(p, mode) {
    if (!p) return '-';
    if (mode === 'duration_sec') return `${p.reps || 0}s`;
    if (mode === 'cardio_min') {
      const dist = Number(p.kg) || 0;
      return dist > 0 ? `${dist}km·${p.reps || 0}m` : `${p.reps || 0} นาที`;
    }
    if (mode === 'bodyweight_reps') {
      const addKg = Number(p.kg) || 0;
      return addKg > 0 ? `+${addKg}×${p.reps || 0}` : `${p.reps || 0} ครั้ง`;
    }
    return `${p.kg || 0}×${p.reps || 0}`;
  }

  // Epley 1RM formula for PR detection
  function calcEpley1RM(kg, reps) {
    const w = Number(kg) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  function getPreviousSets(exerciseId) {
    const history = loadWorkouts();
    for (let i = 0; i < history.length; i++) {
      const ex = (history[i].exercises || []).find((e) => e.id === exerciseId);
      if (ex && Array.isArray(ex.sets) && ex.sets.length > 0) {
        return ex.sets;
      }
    }
    return [];
  }

  function getHistoricalBest1RM(exerciseId) {
    const history = loadWorkouts();
    let best = 0;
    history.forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        if (ex.id !== exerciseId) return;
        (ex.sets || []).forEach((s) => {
          if (s.done !== false && s.type !== 'warmup') {
            const rm = calcEpley1RM(s.kg, s.reps);
            if (rm > best) best = rm;
          }
        });
      });
    });
    return best;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function playBeep() {
    try {
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.value = 0.15;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, 250);
    } catch (e) {}
  }

  function scheduleNativeRestNotification(seconds) {
    try {
      const LN = root.Capacitor?.Plugins?.LocalNotifications;
      if (!LN) return;
      LN.requestPermissions().then(() => {
        LN.cancel({ notifications: [{ id: 9001 }] }).catch(() => {});
        LN.schedule({
          notifications: [{
            id: 9001,
            title: 'PanHoon · หมดเวลาพักแล้ว!',
            body: 'พร้อมลุยเซตต่อไปกันเลย',
            schedule: { at: new Date(Date.now() + seconds * 1000) }
          }]
        }).catch(() => {});
      }).catch(() => {});
    } catch (e) {}
  }

  function cancelNativeRestNotification() {
    try {
      const LN = root.Capacitor?.Plugins?.LocalNotifications;
      if (LN) LN.cancel({ notifications: [{ id: 9001 }] }).catch(() => {});
    } catch (e) {}
  }

  function startRestTimer(seconds) {
    const sec = Number(seconds) || getDefaultRestSec();
    restEndAt = Date.now() + sec * 1000;
    scheduleNativeRestNotification(sec);
    updateRestTimerUI();
    clearInterval(restInterval);
    restInterval = setInterval(updateRestTimerUI, 500);
  }

  function adjustRestTimer(deltaSec) {
    if (!restEndAt) return;
    restEndAt = Math.max(Date.now() + 1000, restEndAt + deltaSec * 1000);
    const rem = Math.ceil((restEndAt - Date.now()) / 1000);
    scheduleNativeRestNotification(rem);
    updateRestTimerUI();
  }

  function stopRestTimer() {
    restEndAt = 0;
    clearInterval(restInterval);
    cancelNativeRestNotification();
    const bar = document.getElementById('workoutRestBar');
    if (bar) bar.classList.add('hidden');
  }

  function updateRestTimerUI() {
    const bar = document.getElementById('workoutRestBar');
    const txt = document.getElementById('workoutRestText');
    if (!bar || !txt) return;
    if (!restEndAt) {
      bar.classList.add('hidden');
      return;
    }
    const rem = Math.ceil((restEndAt - Date.now()) / 1000);
    if (rem <= 0) {
      stopRestTimer();
      playBeep();
      try { root.Capacitor?.Plugins?.Haptics?.notification({ type: 'SUCCESS' }); } catch (e) {}
      toast('หมดเวลาพักแล้ว! ลุยเซตต่อไปเลย');
      return;
    }
    bar.classList.remove('hidden');
    txt.innerText = formatDuration(rem);
  }

  function startWorkout(routineId) {
    if (loadActive()) {
      renderWorkoutView();
      return;
    }
    let name = 'Workout วันนี้';
    let exercises = [];
    if (routineId) {
      const rt = loadRoutines().find((r) => r.id === routineId);
      if (rt) {
        name = rt.name;
        exercises = (rt.exercises || []).map((ex) => {
          const prev = getPreviousSets(ex.id);
          const count = Math.max(1, Number(ex.defaultSets) || prev.length || 3);
          const sets = [];
          for (let i = 0; i < count; i++) {
            const p = prev[i] || prev[prev.length - 1];
            sets.push({ kg: p ? p.kg : '', reps: p ? p.reps : '', type: p?.type || 'normal', done: false });
          }
          return { id: ex.id, name: ex.name, muscle: ex.muscle || 'chest', sets };
        });
      }
    }
    saveActive({
      id: 'wk_' + Date.now(),
      name,
      startedAt: Date.now(),
      exercises
    });
    renderWorkoutView();
  }

  function updateActiveName(val) {
    const active = loadActive();
    if (!active) return;
    active.name = val;
    saveActive(active);
  }

  function addSet(exIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]) return;
    const sets = active.exercises[exIdx].sets;
    const last = sets[sets.length - 1];
    sets.push({ kg: last ? last.kg : '', reps: last ? last.reps : '', type: 'normal', done: false });
    saveActive(active);
    renderWorkoutView();
  }

  function removeSet(exIdx, setIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]) return;
    active.exercises[exIdx].sets.splice(setIdx, 1);
    saveActive(active);
    renderWorkoutView();
  }

  function removeExercise(exIdx) {
    const active = loadActive();
    if (!active) return;
    active.exercises.splice(exIdx, 1);
    saveActive(active);
    renderWorkoutView();
  }

  function updateSetField(exIdx, setIdx, field, val) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]?.sets[setIdx]) return;
    active.exercises[exIdx].sets[setIdx][field] = val === '' ? '' : Number(val);
    saveActive(active);
  }

  function cycleSetTypeAt(exIdx, setIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]?.sets[setIdx]) return;
    const s = active.exercises[exIdx].sets[setIdx];
    s.type = cycleSetType(s.type);
    saveActive(active);
    try { root.Capacitor?.Plugins?.Haptics?.impact({ style: 'LIGHT' }); } catch (e) {}
    renderWorkoutView();
  }

  function applyPreviousSet(exIdx, setIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]?.sets[setIdx]) return;
    const ex = active.exercises[exIdx];
    const prev = getPreviousSets(ex.id);
    const p = prev[setIdx];
    if (!p) return;
    ex.sets[setIdx].kg = p.kg !== undefined && p.kg !== null ? p.kg : '';
    ex.sets[setIdx].reps = p.reps !== undefined && p.reps !== null ? p.reps : '';
    if (p.type) ex.sets[setIdx].type = p.type;
    saveActive(active);
    try { root.Capacitor?.Plugins?.Haptics?.impact({ style: 'LIGHT' }); } catch (e) {}
    renderWorkoutView();
  }

  function applyAllPreviousSets(exIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]) return;
    const ex = active.exercises[exIdx];
    const prev = getPreviousSets(ex.id);
    if (!prev.length) return;
    let filled = 0;
    ex.sets.forEach((s, i) => {
      const p = prev[i] || prev[prev.length - 1];
      if (!p) return;
      if (s.done) return;
      s.kg = p.kg !== undefined && p.kg !== null ? p.kg : '';
      s.reps = p.reps !== undefined && p.reps !== null ? p.reps : '';
      filled += 1;
    });
    if (filled > 0) {
      saveActive(active);
      try { root.Capacitor?.Plugins?.Haptics?.impact({ style: 'LIGHT' }); } catch (e) {}
      toast(`กรอกค่าจากรอบก่อน ${filled} เซตแล้ว`);
      renderWorkoutView();
    }
  }

  function toggleSetDone(exIdx, setIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]?.sets[setIdx]) return;
    const s = active.exercises[exIdx].sets[setIdx];
    s.done = !s.done;
    saveActive(active);
    if (s.done) {
      try { root.Capacitor?.Plugins?.Haptics?.impact({ style: 'MEDIUM' }); } catch (e) {}
      startRestTimer(getDefaultRestSec());
    }
    renderWorkoutView();
  }

  // Plate Calculator modal
  function openPlateCalc(exIdx, setIdx, initialKg) {
    const active = loadActive();
    let kg = Number(initialKg);
    if (!(kg > 0) && active?.exercises[exIdx]?.sets[setIdx]) {
      kg = Number(active.exercises[exIdx].sets[setIdx].kg) || 0;
    }
    plateCalcState = {
      exIdx: Number.isInteger(exIdx) ? exIdx : -1,
      setIdx: Number.isInteger(setIdx) ? setIdx : -1,
      targetKg: kg > 0 ? kg : 60,
      barKg: plateCalcState.barKg || 20
    };
    renderPlateCalcModal();
    document.getElementById('workoutPlateModal')?.classList.remove('hidden');
  }

  function closePlateCalc() {
    document.getElementById('workoutPlateModal')?.classList.add('hidden');
  }

  function setPlateCalcTarget(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return;
    plateCalcState.targetKg = Math.min(500, n);
    renderPlateCalcModal();
  }

  function adjustPlateCalcTarget(delta) {
    plateCalcState.targetKg = Math.max(0, Math.min(500, Math.round((plateCalcState.targetKg + delta) * 2) / 2));
    renderPlateCalcModal();
  }

  function setPlateCalcBar(barKg) {
    plateCalcState.barKg = Number(barKg) || 20;
    renderPlateCalcModal();
  }

  function applyPlateCalcToSet() {
    const active = loadActive();
    const { exIdx, setIdx, targetKg, barKg } = plateCalcState;
    const calc = calcBarbellPlates(targetKg, barKg);
    if (active && active.exercises[exIdx]?.sets[setIdx]) {
      active.exercises[exIdx].sets[setIdx].kg = calc.achievedKg;
      saveActive(active);
      renderWorkoutView();
      toast(`ใส่น้ำหนัก ${calc.achievedKg} kg เรียบร้อยแล้ว`);
    }
    closePlateCalc();
  }

  function renderPlateCalcModal() {
    const body = document.getElementById('workoutPlateBody');
    if (!body) return;
    const calc = calcBarbellPlates(plateCalcState.targetKg, plateCalcState.barKg);
    const plateColor = (kg) => {
      if (kg >= 20) return 'bg-sky-500 text-zinc-950';
      if (kg >= 15) return 'bg-amber-400 text-zinc-950';
      if (kg >= 10) return 'bg-emerald-400 text-zinc-950';
      if (kg >= 5) return 'bg-zinc-200 text-zinc-950';
      return 'bg-zinc-700 text-white';
    };
    const visualPlates = [];
    calc.plates.forEach((p) => {
      for (let i = 0; i < p.count; i++) visualPlates.push(p.kg);
    });
    const canApply = plateCalcState.exIdx >= 0 && plateCalcState.setIdx >= 0;
    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="text-slate-400">น้ำหนักคานบาร์เบล</span>
          <div class="flex items-center gap-1.5">
            ${[20, 15, 10].map((b) => `
              <button type="button" onclick="PanHoonWorkout.setPlateCalcBar(${b})" class="px-2.5 py-1 rounded-lg text-xs font-semibold ${plateCalcState.barKg === b ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-950 border border-zinc-800 text-slate-300'}">${b} kg</button>
            `).join('')}
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="plateTargetInput" class="text-[11px] text-slate-400 block">น้ำหนักรวมที่ต้องการ (kg)</label>
          <div class="flex items-center gap-2">
            <button type="button" onclick="PanHoonWorkout.adjustPlateCalcTarget(-2.5)" class="w-14 h-11 flex-shrink-0 rounded-xl bg-zinc-950 border border-zinc-800 text-slate-200 font-bold text-sm tabular-nums active:scale-95 transition">-2.5</button>
            <input id="plateTargetInput" type="number" step="0.5" inputmode="decimal" value="${plateCalcState.targetKg}" onchange="PanHoonWorkout.setPlateCalcTarget(this.value)" class="flex-1 min-w-0 h-11 rounded-xl bg-zinc-950 border border-sky-500/40 text-center text-xl font-bold text-white tabular-nums outline-none focus:border-sky-400">
            <button type="button" onclick="PanHoonWorkout.adjustPlateCalcTarget(2.5)" class="w-14 h-11 flex-shrink-0 rounded-xl bg-zinc-950 border border-zinc-800 text-slate-200 font-bold text-sm tabular-nums active:scale-95 transition">+2.5</button>
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-zinc-950/90 border border-zinc-800 space-y-3 text-center">
          <div class="text-xs text-slate-400">ใส่ข้างละ <span class="text-sky-400 font-bold text-base tabular-nums">${calc.perSideKg} kg</span></div>
          ${visualPlates.length === 0
            ? `<div class="text-xs text-slate-500 py-2">${plateCalcState.targetKg <= plateCalcState.barKg ? 'ใช้คานเปล่าได้เลย' : 'ไม่มีแผ่นที่พอดีกับน้ำหนักนี้'}</div>`
            : `<div class="flex flex-wrap items-center justify-center gap-1.5">
                ${calc.plates.map((p) => `
                  <span class="px-2.5 py-1.5 rounded-xl text-xs font-bold tabular-nums ${plateColor(p.kg)}">${p.kg} kg × ${p.count}</span>
                `).join('')}
              </div>`
          }
          <div class="text-[11px] text-slate-400 tabular-nums">
            รวมจริง <span class="text-white font-semibold">${calc.achievedKg} kg</span>
            ${calc.remainderKg > 0 ? ` · <span class="text-amber-400">ขาดอีก ${calc.remainderKg} kg</span>` : ''}
          </div>
        </div>

        ${canApply
          ? `<button type="button" onclick="PanHoonWorkout.applyPlateCalcToSet()" class="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-xs active:scale-[0.98] transition">ใส่น้ำหนัก ${calc.achievedKg} kg ลงเซตนี้</button>`
          : `<button type="button" onclick="PanHoonWorkout.closePlateCalc()" class="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-xs active:scale-[0.98] transition">ปิด</button>`
        }
      </div>
    `;
  }

  async function cancelWorkout() {
    if (!(await askConfirm('ยกเลิกการฝึกครั้งนี้ใช่หรือไม่? ข้อมูลที่จดไว้จะไม่ถูกบันทึก', {
      title: 'ยกเลิกการฝึก',
      confirmText: 'ยกเลิกการฝึก',
      cancelText: 'ฝึกต่อ',
      danger: true
    }))) return;
    stopRestTimer();
    clearInterval(elapsedInterval);
    saveActive(null);
    renderWorkoutView();
  }

  function finishWorkout() {
    const active = loadActive();
    if (!active) return;

    const cleanedExercises = (active.exercises || [])
      .map((ex) => {
        const mode = getTrackingModeFor(ex);
        const validSets = (ex.sets || []).filter((s) => {
          if (s.done) return true;
          if (mode === 'weight_reps') return Number(s.kg) > 0 && Number(s.reps) > 0;
          return Number(s.reps) > 0;
        });
        return { ...ex, mode, sets: validSets };
      })
      .filter((ex) => ex.sets.length > 0);

    if (cleanedExercises.length === 0) {
      toast('กรุณาติ๊กถูกหรือกรอกอย่างน้อย 1 เซตก่อนจบการฝึก');
      return;
    }

    let totalVolume = 0;
    let totalSets = 0;
    let prCount = 0;
    let cardioMinTotal = 0;

    cleanedExercises.forEach((ex) => {
      const mode = ex.mode || getTrackingModeFor(ex);
      const prevBest = mode === 'weight_reps' ? getHistoricalBest1RM(ex.id) : 0;
      let sessionBest = 0;
      ex.sets.forEach((s) => {
        const kg = Number(s.kg) || 0;
        const reps = Number(s.reps) || 0;
        if (mode === 'cardio_min') {
          cardioMinTotal += reps;
        } else if (mode === 'weight_reps') {
          totalVolume += kg * reps;
        } else if (mode === 'bodyweight_reps' && kg > 0) {
          totalVolume += kg * reps;
        }
        totalSets += 1;
        if (mode === 'weight_reps' && s.type !== 'warmup') {
          const rm = calcEpley1RM(kg, reps);
          if (rm > sessionBest) sessionBest = rm;
        }
      });
      if (mode === 'weight_reps' && prevBest > 0 && sessionBest > prevBest) {
        ex.isPR = true;
        prCount++;
      }
    });

    const durationSec = Math.max(60, Math.round((Date.now() - active.startedAt) / 1000));
    const strengthMin = Math.max(0, (durationSec / 60) - cardioMinTotal);
    const estBurnKcal = Math.round(strengthMin * 5.2 + cardioMinTotal * 8.0);

    const record = {
      id: active.id,
      date: todayStr(),
      name: (active.name || 'Workout วันนี้').trim(),
      startedAt: active.startedAt,
      durationSec,
      totalVolume: Math.round(totalVolume),
      totalSets,
      estBurnKcal,
      prCount,
      exercises: cleanedExercises
    };

    const history = loadWorkouts();
    history.unshift(record);
    saveWorkouts(history);

    stopRestTimer();
    clearInterval(elapsedInterval);
    saveActive(null);
    renderWorkoutView();
    if (typeof root.renderHomeDashboard === 'function') root.renderHomeDashboard();
    toast(`จบการฝึก! Volume ${record.totalVolume.toLocaleString()} kg · ${totalSets} เซต${prCount > 0 ? ` · New PR ${prCount} ท่า!` : ''}`);
  }

  function saveFinishedAsRoutine(workoutId) {
    const wk = loadWorkouts().find((w) => w.id === workoutId);
    if (!wk) return;
    const routines = loadRoutines();
    routines.unshift({
      id: 'rt_' + Date.now(),
      name: wk.name,
      exercises: (wk.exercises || []).map((ex) => ({
        id: ex.id,
        name: ex.name,
        muscle: ex.muscle || 'chest',
        defaultSets: Math.max(1, (ex.sets || []).length)
      }))
    });
    saveRoutines(routines);
    renderWorkoutView();
    toast(`บันทึกตาราง "${wk.name}" ไว้ใช้ซ้ำแล้ว`);
  }

  async function deleteWorkout(workoutId) {
    if (!(await askConfirm('ลบประวัติการฝึกนี้ใช่หรือไม่?', {
      title: 'ลบประวัติการฝึก',
      confirmText: 'ลบประวัติ',
      danger: true
    }))) return;
    saveWorkouts(loadWorkouts().filter((w) => w.id !== workoutId));
    renderWorkoutView();
  }

  async function deleteRoutine(routineId) {
    if (!(await askConfirm('ลบตารางเวทนี้ใช่หรือไม่?', {
      title: 'ลบตารางเวท',
      confirmText: 'ลบตาราง',
      danger: true
    }))) return;
    saveRoutines(loadRoutines().filter((r) => r.id !== routineId));
    renderWorkoutView();
  }

  function openRoutineEditor(routineId) {
    if (routineId) {
      const found = loadRoutines().find((r) => r.id === routineId);
      if (!found) return;
      editingRoutine = JSON.parse(JSON.stringify(found));
    } else {
      editingRoutine = {
        id: 'rt_' + Date.now(),
        name: 'ตารางเวทใหม่',
        exercises: []
      };
    }
    renderWorkoutView();
  }

  function closeRoutineEditor() {
    editingRoutine = null;
    renderWorkoutView();
  }

  function updateEditingRoutineName(val) {
    if (editingRoutine) editingRoutine.name = val;
  }

  function adjustRoutineExSets(idx, delta) {
    if (!editingRoutine || !editingRoutine.exercises[idx]) return;
    const cur = Number(editingRoutine.exercises[idx].defaultSets) || 3;
    editingRoutine.exercises[idx].defaultSets = Math.max(1, Math.min(10, cur + delta));
    renderWorkoutView();
  }

  function moveRoutineEx(idx, dir) {
    if (!editingRoutine) return;
    const target = idx + dir;
    if (target < 0 || target >= editingRoutine.exercises.length) return;
    const arr = editingRoutine.exercises;
    const tmp = arr[idx];
    arr[idx] = arr[target];
    arr[target] = tmp;
    renderWorkoutView();
  }

  function removeRoutineEx(idx) {
    if (!editingRoutine) return;
    editingRoutine.exercises.splice(idx, 1);
    renderWorkoutView();
  }

  function saveEditedRoutine() {
    if (!editingRoutine) return;
    editingRoutine.name = (editingRoutine.name || 'ตารางเวทของฉัน').trim();
    if (editingRoutine.exercises.length === 0) {
      toast('กรุณาเพิ่มอย่างน้อย 1 ท่าเข้าตารางก่อนบันทึก');
      return;
    }
    const list = loadRoutines();
    const idx = list.findIndex((r) => r.id === editingRoutine.id);
    if (idx !== -1) list[idx] = editingRoutine;
    else list.unshift(editingRoutine);
    saveRoutines(list);
    const savedName = editingRoutine.name;
    editingRoutine = null;
    renderWorkoutView();
    toast(`บันทึกตาราง "${savedName}" เรียบร้อยแล้ว`);
  }

  function toggleCue(id) {
    expandedCueIds[id] = !expandedCueIds[id];
    ensureDemoAnimator();
    renderExercisePicker();
    renderWorkoutView();
  }

  function openExercisePicker(mode = 'active') {
    pickerMode = mode;
    swapTargetIdx = -1;
    pickerMuscle = 'all';
    const titleEl = document.getElementById('exercisePickerTitle');
    if (titleEl) titleEl.textContent = mode === 'routine' ? 'เพิ่มท่าเข้าตารางเวท' : 'เลือกท่าออกกำลังกาย';
    const search = document.getElementById('workoutExSearch');
    if (search) search.value = '';
    renderExercisePicker();
    document.getElementById('exercisePickerModal')?.classList.remove('hidden');
  }

  function openSwapPicker(exIdx) {
    const active = loadActive();
    if (!active || !active.exercises[exIdx]) return;
    pickerMode = 'swap';
    swapTargetIdx = exIdx;
    pickerMuscle = active.exercises[exIdx].muscle || 'all';
    const titleEl = document.getElementById('exercisePickerTitle');
    if (titleEl) titleEl.textContent = 'สลับท่า (กล้ามเนื้อเดียวกัน)';
    const search = document.getElementById('workoutExSearch');
    if (search) search.value = '';
    renderExercisePicker();
    document.getElementById('exercisePickerModal')?.classList.remove('hidden');
  }

  function closeExercisePicker() {
    document.getElementById('exercisePickerModal')?.classList.add('hidden');
    if (pickerMode === 'swap') {
      pickerMode = 'active';
      swapTargetIdx = -1;
    }
  }

  function setPickerMuscle(m) {
    pickerMuscle = m;
    renderExercisePicker();
  }

  function renderExercisePicker() {
    const modelEl = document.getElementById('workoutBodyModelBox');
    const tabsEl = document.getElementById('workoutMuscleTabs');
    const listEl = document.getElementById('workoutExList');
    const q = (document.getElementById('workoutExSearch')?.value || '').trim().toLowerCase();
    const lib = getLib();
    if (modelEl && typeof lib.renderBodyModelSVG === 'function') {
      modelEl.innerHTML = lib.renderBodyModelSVG(pickerMuscle, 'PanHoonWorkout.setPickerMuscle');
    }
    if (tabsEl) {
      tabsEl.innerHTML = lib.MUSCLE_GROUPS.map((g) => `
        <button type="button" onclick="PanHoonWorkout.setPickerMuscle('${g.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${pickerMuscle === g.id ? 'bg-sky-500 text-zinc-950 font-semibold' : 'bg-zinc-950 border border-zinc-800 text-slate-400'}">${g.label}</button>
      `).join('');
    }
    if (listEl) {
      const filtered = getAllExercises().filter((ex) => {
        if (pickerMuscle !== 'all' && ex.muscle !== pickerMuscle) return false;
        if (q && !(`${ex.name} ${ex.th || ''} ${ex.eq || ''}`.toLowerCase().includes(q))) return false;
        return true;
      });
      listEl.innerHTML = filtered.length === 0
        ? '<div class="text-xs text-slate-500 text-center py-4">ไม่พบท่าที่ค้นหา — เพิ่มท่าใหม่เองด้านล่างได้เลย</div>'
        : filtered.map((ex) => {
            const imgs = typeof lib.getExerciseImages === 'function' ? lib.getExerciseImages(ex) : null;
            const showCue = !!expandedCueIds['pk_' + ex.id];
            const demoHtml = showCue && typeof lib.renderExerciseDemoBox === 'function' ? lib.renderExerciseDemoBox(ex) : '';
            return `
              <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div class="flex items-center justify-between gap-2.5">
                  <button type="button" onclick="PanHoonWorkout.toggleCue('pk_${escHtml(ex.id)}')" class="w-11 h-11 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 flex-shrink-0 flex items-center justify-center" title="แตะดูท่าสาธิต">
                    ${imgs ? `<img src="${imgs.start}" alt="" loading="lazy" class="w-full h-full object-cover">` : `<i class="ph-bold ph-barbell text-slate-500"></i>`}
                  </button>
                  <button type="button" onclick="PanHoonWorkout.pickExercise('${escHtml(ex.id)}')" class="flex-1 min-w-0 text-left">
                    <div class="text-xs font-medium text-white truncate">${escHtml(ex.name)}</div>
                    <div class="text-[10px] text-slate-400">${escHtml(ex.th || '')} · ${escHtml(ex.eq || 'Custom')}</div>
                  </button>
                  <div class="flex items-center gap-1.5 flex-shrink-0">
                    <button type="button" onclick="PanHoonWorkout.toggleCue('pk_${escHtml(ex.id)}')" title="ดูท่าสาธิตและวิธีเล่น" class="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 ${showCue ? 'text-sky-400 border-sky-500/40' : 'text-slate-400'} text-xs flex items-center justify-center">
                      <i class="ph-bold ph-play-circle"></i>
                    </button>
                    <button type="button" onclick="PanHoonWorkout.pickExercise('${escHtml(ex.id)}')" class="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs flex items-center justify-center">
                      <i class="ph-bold ${pickerMode === 'swap' ? 'ph-arrows-left-right' : 'ph-plus'}"></i>
                    </button>
                  </div>
                </div>
                ${demoHtml}
              </div>
            `;
          }).join('');
    }
  }

  function pickExercise(exId) {
    const ex = getAllExercises().find((e) => e.id === exId);
    if (!ex) return;

    if (pickerMode === 'swap' && swapTargetIdx >= 0) {
      const active = loadActive();
      if (active && active.exercises[swapTargetIdx]) {
        const oldEx = active.exercises[swapTargetIdx];
        const count = Math.max(1, (oldEx.sets || []).length || 3);
        const prev = getPreviousSets(ex.id);
        const sets = [];
        for (let i = 0; i < count; i++) {
          const p = prev[i] || prev[prev.length - 1];
          sets.push({ kg: p ? p.kg : '', reps: p ? p.reps : '', type: oldEx.sets?.[i]?.type || 'normal', done: false });
        }
        active.exercises[swapTargetIdx] = { id: ex.id, name: ex.name, muscle: ex.muscle || oldEx.muscle, sets };
        saveActive(active);
        toast(`สลับเป็น "${ex.name}" แล้ว`);
      }
      pickerMode = 'active';
      swapTargetIdx = -1;
      closeExercisePicker();
      renderWorkoutView();
      return;
    }

    if (pickerMode === 'routine' && editingRoutine) {
      if (!editingRoutine.exercises.some((e) => e.id === ex.id)) {
        editingRoutine.exercises.push({ id: ex.id, name: ex.name, muscle: ex.muscle || 'chest', defaultSets: 3 });
      }
      closeExercisePicker();
      renderWorkoutView();
      return;
    }

    const active = loadActive();
    if (!active) {
      saveActive({
        id: 'wk_' + Date.now(),
        name: 'Workout วันนี้',
        startedAt: Date.now(),
        exercises: []
      });
    }
    const cur = loadActive();
    const prev = getPreviousSets(ex.id);
    const sets = prev.length > 0
      ? prev.map((p) => ({ kg: p.kg, reps: p.reps, type: p.type || 'normal', done: false }))
      : [{ kg: '', reps: '', type: 'normal', done: false }, { kg: '', reps: '', type: 'normal', done: false }, { kg: '', reps: '', type: 'normal', done: false }];
    cur.exercises.push({ id: ex.id, name: ex.name, muscle: ex.muscle, sets });
    saveActive(cur);
    closeExercisePicker();
    renderWorkoutView();
  }

  function addCustomExercise() {
    const nameEl = document.getElementById('customExNameInput');
    const muscleEl = document.getElementById('customExMuscleSelect');
    const name = (nameEl?.value || '').trim();
    if (!name) return;
    const custom = loadCustomExercises();
    const newEx = { id: 'cx_' + Date.now(), name, th: 'ท่าที่เพิ่มเอง', muscle: muscleEl?.value || 'chest', eq: 'Custom' };
    custom.unshift(newEx);
    localStorage.setItem(KEY_CUSTOM_EX, JSON.stringify(custom));
    if (nameEl) nameEl.value = '';
    pickExercise(newEx.id);
  }

  function renderWorkoutView() {
    const container = document.getElementById('workoutRoot');
    if (!container) return;

    const active = loadActive();
    clearInterval(elapsedInterval);

    // Routine Editor Screen
    if (editingRoutine) {
      const lib = getLib();
      container.innerHTML = `
        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-zinc-900 border border-sky-500/30 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
                <i class="ph-bold ph-pencil-simple"></i> แก้ไขตารางเวท
              </span>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="PanHoonWorkout.closeRoutineEditor()" class="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 text-xs">ยกเลิก</button>
                <button type="button" onclick="PanHoonWorkout.saveEditedRoutine()" class="px-3 py-1.5 rounded-lg bg-sky-500 text-zinc-950 text-xs font-semibold">บันทึกตาราง</button>
              </div>
            </div>
            <div>
              <label class="text-[11px] text-slate-400 block mb-1">ชื่อตารางเวท</label>
              <input type="text" value="${escHtml(editingRoutine.name)}" oninput="PanHoonWorkout.updateEditingRoutineName(this.value)" class="w-full p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white font-medium outline-none focus:border-sky-500">
            </div>
          </div>

          <div class="space-y-2">
            <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1">ท่าในตาราง (${editingRoutine.exercises.length} ท่า)</div>
            ${editingRoutine.exercises.length === 0
              ? '<div class="p-5 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center text-xs text-slate-500">ยังไม่มีท่าในตาราง กด "+ เพิ่มท่าจากโมเดล" ด้านล่างได้เลย</div>'
              : editingRoutine.exercises.map((ex, idx) => {
                  const fullEx = resolveFullExercise(ex) || ex;
                  const showCue = !!expandedCueIds['rt_' + ex.id];
                  return `
                    <div class="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-xs font-semibold text-white truncate">${idx + 1}. ${escHtml(ex.name)}</div>
                          <div class="text-[10px] text-slate-400">${escHtml(fullEx.th || '')}</div>
                        </div>
                        <div class="flex items-center gap-1 flex-shrink-0">
                          <button type="button" onclick="PanHoonWorkout.toggleCue('rt_${escHtml(ex.id)}')" title="วิธีเล่นที่ถูกต้อง" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 hover:text-sky-400 text-xs flex items-center justify-center"><i class="ph-bold ph-info"></i></button>
                          <button type="button" onclick="PanHoonWorkout.moveRoutineEx(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 disabled:opacity-30 text-xs flex items-center justify-center"><i class="ph-bold ph-arrow-up"></i></button>
                          <button type="button" onclick="PanHoonWorkout.moveRoutineEx(${idx}, 1)" ${idx === editingRoutine.exercises.length - 1 ? 'disabled' : ''} class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 disabled:opacity-30 text-xs flex items-center justify-center"><i class="ph-bold ph-arrow-down"></i></button>
                          <button type="button" onclick="PanHoonWorkout.removeRoutineEx(${idx})" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-rose-400 text-xs flex items-center justify-center"><i class="ph-bold ph-trash"></i></button>
                        </div>
                      </div>
                      <div class="flex items-center justify-between text-[11px] pt-1 border-t border-zinc-800/60">
                        <span class="text-slate-400">จำนวนเซตเริ่มต้น</span>
                        <div class="flex items-center gap-2">
                          <button type="button" onclick="PanHoonWorkout.adjustRoutineExSets(${idx}, -1)" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300 flex items-center justify-center font-bold">-</button>
                          <span class="font-semibold text-white w-12 text-center tabular-nums">${ex.defaultSets || 3} เซต</span>
                          <button type="button" onclick="PanHoonWorkout.adjustRoutineExSets(${idx}, 1)" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300 flex items-center justify-center font-bold">+</button>
                        </div>
                      </div>
                      ${showCue && typeof lib.renderExerciseDemoBox === 'function' ? lib.renderExerciseDemoBox(fullEx) : ''}
                    </div>
                  `;
                }).join('')
            }
          </div>

          <button type="button" onclick="PanHoonWorkout.openPicker('routine')" class="w-full py-3 rounded-2xl bg-zinc-900 border border-sky-500/30 text-sky-400 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i class="ph-bold ph-plus-circle text-base"></i> เพิ่มท่าจากโมเดลกล้ามเนื้อ
          </button>
        </div>
      `;
      return;
    }

    if (active) {
      const restSec = getDefaultRestSec();
      let liveTotalSets = 0;
      let liveDoneSets = 0;
      let liveVolume = 0;
      (active.exercises || []).forEach((ex) => {
        const mode = getTrackingModeFor(ex);
        (ex.sets || []).forEach((s) => {
          liveTotalSets += 1;
          if (s.done) {
            liveDoneSets += 1;
            if (mode === 'weight_reps' || (mode === 'bodyweight_reps' && Number(s.kg) > 0)) {
              liveVolume += (Number(s.kg) || 0) * (Number(s.reps) || 0);
            }
          }
        });
      });
      const pctDone = liveTotalSets > 0 ? Math.round((liveDoneSets / liveTotalSets) * 100) : 0;

      container.innerHTML = `
        <div class="space-y-4">
          <!-- Active Workout Header -->
          <div class="p-4 rounded-2xl bg-zinc-900 border border-sky-500/35 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <input type="text" value="${escHtml(active.name)}" oninput="PanHoonWorkout.updateActiveName(this.value)" class="flex-1 min-w-0 bg-transparent text-base font-semibold text-white outline-none border-b border-transparent focus:border-sky-500">
              <span id="activeWorkoutElapsed" class="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-mono font-semibold tabular-nums">${formatDuration((Date.now() - active.startedAt) / 1000)}</span>
            </div>
            <div class="space-y-1.5">
              <div class="flex items-center justify-between text-[11px] tabular-nums">
                <span class="text-slate-400">ความคืบหน้า <span class="text-white font-semibold">${liveDoneSets}/${liveTotalSets}</span> เซต</span>
                <span class="text-sky-400 font-semibold">Volume ${Math.round(liveVolume).toLocaleString()} kg</span>
              </div>
              <div class="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div class="h-full rounded-full bg-sky-500 transition-all duration-300" style="width:${pctDone}%"></div>
              </div>
            </div>
            <div class="flex items-center justify-between gap-2 text-[11px] text-slate-400 flex-wrap">
              <div class="flex items-center gap-1.5">
                <span>พัก:</span>
                ${[60, 90, 120].map((s) => `
                  <button type="button" onclick="PanHoonWorkout.setDefaultRest(${s})" class="px-2 py-1 rounded-md tabular-nums ${restSec === s ? 'bg-sky-500 text-zinc-950 font-semibold' : 'bg-zinc-950 border border-zinc-800 text-slate-400'}">${s}s</button>
                `).join('')}
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="PanHoonWorkout.cancelWorkout()" class="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-rose-400 font-medium">ยกเลิก</button>
                <button type="button" onclick="PanHoonWorkout.finishWorkout()" class="px-3 py-1.5 rounded-lg bg-sky-500 text-zinc-950 font-semibold">จบการฝึก</button>
              </div>
            </div>
          </div>

          <!-- Rest Timer Bar -->
          <div id="workoutRestBar" class="${restEndAt ? '' : 'hidden'} p-3 rounded-2xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sky-400">
              <i class="ph-bold ph-timer text-lg"></i>
              <span class="text-xs font-medium">เวลาพัก</span>
              <span id="workoutRestText" class="text-base font-mono font-semibold tabular-nums">01:30</span>
            </div>
            <div class="flex items-center gap-1.5 text-[11px]">
              <button type="button" onclick="PanHoonWorkout.adjustRest(-15)" class="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300">-15s</button>
              <button type="button" onclick="PanHoonWorkout.adjustRest(15)" class="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300">+15s</button>
              <button type="button" onclick="PanHoonWorkout.stopRest()" class="px-2.5 py-1 rounded-lg bg-sky-500 text-zinc-950 font-semibold">ข้าม</button>
            </div>
          </div>

          <!-- Exercises -->
          <div class="space-y-3">
            ${active.exercises.length === 0
              ? '<div class="p-6 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center text-xs text-slate-400">ยังไม่มีท่าออกกำลังกาย กด "+ เพิ่มท่า" ด้านล่างได้เลย</div>'
              : active.exercises.map((ex, exIdx) => {
                  const fullEx = resolveFullExercise(ex) || ex;
                  const mode = getTrackingMode(fullEx);
                  const isBarbell = fullEx.eq === 'Barbell';
                  const prev = getPreviousSets(ex.id);
                  const note = getExerciseNote(ex.id);
                  const showNote = !!expandedNoteIds[ex.id] || !!note;
                  const firstKg = Number(ex.sets?.[0]?.kg) || 0;

                  const col3Label = mode === 'cardio_min' ? 'กม.' : (mode === 'bodyweight_reps' ? '+kg' : 'kg');
                  const col4Label = mode === 'duration_sec' ? 'วินาที' : (mode === 'cardio_min' ? 'นาที' : 'ครั้ง');
                  let workingNum = 0;

                  return `
                    <div class="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2.5">
                      <div class="space-y-2">
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2.5 min-w-0 flex-1">
                            ${(() => { const im = getLib().getExerciseImages?.(fullEx); return im ? `<button type="button" onclick="PanHoonWorkout.toggleCue('ac_${escHtml(ex.id)}')" class="w-10 h-10 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 flex-shrink-0"><img src="${im.start}" alt="" loading="lazy" class="w-full h-full object-cover"></button>` : ''; })()}
                            <div class="min-w-0">
                              <div class="text-sm font-semibold text-sky-400 leading-snug">${escHtml(ex.name)}</div>
                              ${mode !== 'weight_reps' ? `<div class="text-[11px] text-slate-400">${mode === 'duration_sec' ? 'จับเวลาเป็นวินาที' : (mode === 'cardio_min' ? 'คาร์ดิโอ (กม. / นาที)' : 'บอดี้เวท (+kg ถ่วงเสริมได้)')}</div>` : (fullEx.th ? `<div class="text-[11px] text-slate-400 truncate">${escHtml(fullEx.th)}</div>` : '')}
                            </div>
                          </div>
                          <button type="button" onclick="PanHoonWorkout.removeExercise(${exIdx})" title="ลบท่า" aria-label="ลบท่า" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-500 hover:text-rose-400 text-sm flex items-center justify-center flex-shrink-0"><i class="ph-bold ph-trash"></i></button>
                        </div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                          ${isBarbell ? `<button type="button" onclick="PanHoonWorkout.openPlateCalc(${exIdx}, 0, ${firstKg})" class="h-7 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-medium text-slate-300 hover:text-sky-400 hover:border-sky-500/40 inline-flex items-center gap-1 active:scale-95 transition"><i class="ph-bold ph-disc text-sky-400"></i><span>แผ่นเหล็ก</span></button>` : ''}
                          <button type="button" onclick="PanHoonWorkout.openSwapPicker(${exIdx})" class="h-7 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-medium text-slate-300 hover:text-sky-400 hover:border-sky-500/40 inline-flex items-center gap-1 active:scale-95 transition"><i class="ph-bold ph-arrows-left-right text-sky-400"></i><span>สลับท่า</span></button>
                          <button type="button" onclick="PanHoonWorkout.toggleNote('${escHtml(ex.id)}')" class="h-7 px-2.5 rounded-lg bg-zinc-950 border ${showNote ? 'text-sky-400 border-sky-500/45' : 'text-slate-300 border-zinc-800'} text-[11px] font-medium inline-flex items-center gap-1 active:scale-95 transition"><i class="ph-bold ph-note-pencil"></i><span>โน้ต</span></button>
                          <button type="button" onclick="PanHoonWorkout.toggleCue('ac_${escHtml(ex.id)}')" class="h-7 px-2.5 rounded-lg bg-zinc-950 border ${expandedCueIds['ac_' + ex.id] ? 'text-sky-400 border-sky-500/45' : 'text-slate-300 border-zinc-800'} text-[11px] font-medium inline-flex items-center gap-1 active:scale-95 transition"><i class="ph-bold ph-play-circle"></i><span>สาธิต</span></button>
                        </div>
                      </div>

                      ${showNote ? `
                        <input type="text" value="${escHtml(note)}" onchange="PanHoonWorkout.setExerciseNote('${escHtml(ex.id)}', this.value)" placeholder="โน้ตจำเครื่อง เช่น เบาะรูที่ 3 · จับกว้าง..." class="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-sky-500">
                      ` : ''}

                      ${expandedCueIds['ac_' + ex.id] && typeof getLib().renderExerciseDemoBox === 'function' ? getLib().renderExerciseDemoBox(fullEx) : ''}

                      <div class="grid grid-cols-12 gap-1.5 text-[10px] text-slate-500 text-center font-medium px-1">
                        <div class="col-span-2">เซต</div>
                        <div class="col-span-2">ก่อน</div>
                        ${mode === 'duration_sec'
                          ? `<div class="col-span-6">${col4Label}</div>`
                          : `<div class="col-span-3">${col3Label}</div><div class="col-span-3">${col4Label}</div>`
                        }
                        <div class="col-span-2">จบ</div>
                      </div>

                      <div class="space-y-1.5">
                        ${ex.sets.map((s, sIdx) => {
                          const sType = s.type || 'normal';
                          if (sType !== 'warmup') workingNum += 1;
                          const badgeTxt = formatSetBadge(sType, workingNum);
                          const p = prev[sIdx];
                          const prevTxt = formatPrevText(p, mode);
                          return `
                            <div class="grid grid-cols-12 gap-1.5 items-center text-xs p-1 rounded-xl ${s.done ? 'bg-sky-500/10' : ''}">
                              <div class="col-span-2 flex justify-center">
                                <button type="button" onclick="PanHoonWorkout.cycleSetTypeAt(${exIdx},${sIdx})" title="${setTypeTitle(sType)}" class="w-9 h-9 rounded-lg font-bold text-xs tabular-nums flex items-center justify-center active:scale-95 transition ${setBadgeClass(sType)}">${badgeTxt}</button>
                              </div>
                              <div class="col-span-2 flex justify-center">
                                ${p
                                  ? `<button type="button" onclick="PanHoonWorkout.applyPreviousSet(${exIdx},${sIdx})" title="แตะเพื่อกรอกค่าจากรอบก่อน" class="w-full h-9 px-1 rounded-lg bg-zinc-950/70 border border-zinc-800/80 text-[10px] text-slate-300 hover:text-sky-400 hover:border-sky-500/40 tabular-nums truncate active:scale-95 transition">${prevTxt}</button>`
                                  : `<span class="text-[11px] text-slate-600">-</span>`
                                }
                              </div>
                              ${mode === 'duration_sec'
                                ? `<div class="col-span-6">
                                    <input type="number" inputmode="numeric" value="${s.reps}" placeholder="วินาที" onchange="PanHoonWorkout.updateSetField(${exIdx},${sIdx},'reps',this.value)" class="w-full h-9 px-2 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-white text-xs tabular-nums outline-none focus:border-sky-500">
                                  </div>`
                                : `<div class="col-span-3">
                                    <input type="number" step="0.5" inputmode="decimal" value="${s.kg}" placeholder="${mode === 'bodyweight_reps' ? '0' : '0'}" onchange="PanHoonWorkout.updateSetField(${exIdx},${sIdx},'kg',this.value)" class="w-full h-9 px-1 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-white text-xs tabular-nums outline-none focus:border-sky-500">
                                  </div>
                                  <div class="col-span-3">
                                    <input type="number" inputmode="numeric" value="${s.reps}" placeholder="0" onchange="PanHoonWorkout.updateSetField(${exIdx},${sIdx},'reps',this.value)" class="w-full h-9 px-1 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-white text-xs tabular-nums outline-none focus:border-sky-500">
                                  </div>`
                              }
                              <div class="col-span-2 flex items-center justify-center">
                                <button type="button" onclick="PanHoonWorkout.toggleSetDone(${exIdx},${sIdx})" aria-label="จบเซตที่ ${sIdx + 1}" class="w-9 h-9 rounded-lg flex items-center justify-center active:scale-95 transition ${s.done ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-950 border border-zinc-800 text-slate-400'}">
                                  <i class="ph-bold ph-check"></i>
                                </button>
                              </div>
                            </div>
                          `;
                        }).join('')}
                      </div>

                      <div class="flex items-center justify-between gap-2 pt-1 flex-wrap">
                        <div class="flex items-center gap-3">
                          <button type="button" onclick="PanHoonWorkout.addSet(${exIdx})" class="text-[11px] font-semibold text-sky-400 flex items-center gap-1">
                            <i class="ph-bold ph-plus"></i> เพิ่มเซต
                          </button>
                          ${prev.length > 0 ? `<button type="button" onclick="PanHoonWorkout.applyAllPreviousSets(${exIdx})" class="text-[11px] font-medium text-slate-300 hover:text-sky-400 flex items-center gap-1"><i class="ph-bold ph-clock-counter-clockwise"></i> กรอกรอบก่อน</button>` : ''}
                        </div>
                        ${ex.sets.length > 1 ? `<button type="button" onclick="PanHoonWorkout.removeSet(${exIdx},${ex.sets.length - 1})" class="text-[11px] text-slate-500 hover:text-rose-400">ลบเซตสุดท้าย</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')
            }
          </div>

          <button type="button" onclick="PanHoonWorkout.openPicker('active')" class="w-full py-3 rounded-2xl bg-zinc-900 border border-sky-500/30 text-sky-400 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i class="ph-bold ph-plus-circle text-base"></i> เพิ่มท่าออกกำลังกาย
          </button>
        </div>
      `;

      elapsedInterval = setInterval(() => {
        const el = document.getElementById('activeWorkoutElapsed');
        if (el && loadActive()) {
          el.innerText = formatDuration((Date.now() - active.startedAt) / 1000);
        }
      }, 1000);
      updateRestTimerUI();
      return;
    }

    // Idle Workout Hub: Summary + Routines + History (Electric Sky/Cobalt theme)
    const workouts = loadWorkouts();
    const routines = loadRoutines();
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoStr = typeof root.getLocalDateString === 'function' ? root.getLocalDateString(weekAgo) : todayStr();
    const weekWorkouts = workouts.filter((w) => w.date >= weekAgoStr);
    const weekVolume = weekWorkouts.reduce((s, w) => s + (Number(w.totalVolume) || 0), 0);
    const weekBurn = weekWorkouts.reduce((s, w) => s + (Number(w.estBurnKcal) || 0), 0);

    const muscleSetCounts = {};
    let maxMuscleSets = 0;
    weekWorkouts.forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        const m = ex.muscle || 'chest';
        const cnt = (ex.sets || []).length;
        muscleSetCounts[m] = (muscleSetCounts[m] || 0) + cnt;
        if (muscleSetCounts[m] > maxMuscleSets) maxMuscleSets = muscleSetCounts[m];
      });
    });
    const groupHeat = {};
    if (maxMuscleSets > 0) {
      Object.keys(muscleSetCounts).forEach((m) => {
        groupHeat[m] = muscleSetCounts[m] / maxMuscleSets;
      });
    }
    const weeklyMapHtml = root.PanHoonMuscleMap
      ? root.PanHoonMuscleMap.renderDualMuscleMap({
          groupHeat,
          title: 'แผนที่กล้ามเนื้อ 7 วันล่าสุด (Heatmap)',
          badge: maxMuscleSets > 0 ? `สูงสุด ${maxMuscleSets} เซต` : 'ยังไม่มีบันทึก',
          heightClass: 'h-36'
        })
      : '';

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Weekly Workout Summary + Muscle Heatmap -->
        <div class="p-4 rounded-2xl bg-zinc-900 border border-sky-500/30 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-semibold text-white flex items-center gap-1.5">
              <i class="ph-bold ph-barbell text-sky-400 text-base"></i> สรุปเวท 7 วันล่าสุด
            </div>
            <span class="text-[11px] text-sky-400 font-medium tabular-nums">${weekWorkouts.length} ครั้ง</span>
          </div>
          ${weeklyMapHtml}
          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <div class="text-[10px] text-slate-400">จำนวนครั้ง</div>
              <div class="text-sm font-semibold text-white mt-0.5 tabular-nums">${weekWorkouts.length} วัน</div>
            </div>
            <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <div class="text-[10px] text-slate-400">น้ำหนักยกรวม</div>
              <div class="text-sm font-semibold text-sky-400 mt-0.5 tabular-nums">${weekVolume.toLocaleString()} kg</div>
            </div>
            <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <div class="text-[10px] text-slate-400">เบิร์นโดยประมาณ</div>
              <div class="text-sm font-semibold text-amber-400 mt-0.5 tabular-nums">~${weekBurn} kcal</div>
            </div>
          </div>
          <div class="flex gap-2">
            <button type="button" onclick="PanHoonWorkout.startWorkout()" class="flex-1 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition">
              <i class="ph-bold ph-play-fill"></i> เริ่มเล่นเวทแบบอิสระ
            </button>
            <button type="button" onclick="PanHoonWorkout.openPlateCalc(-1, -1, 60)" title="คำนวณแผ่นเหล็กบาร์เบล" aria-label="คำนวณแผ่นเหล็กบาร์เบล" class="px-3.5 py-3 rounded-xl bg-zinc-950 border border-sky-500/35 text-sky-400 text-xs font-semibold flex items-center justify-center gap-1 active:scale-[0.98] transition whitespace-nowrap">
              <i class="ph-bold ph-disc text-base"></i><span>แผ่นเหล็ก</span>
            </button>
          </div>
        </div>

        <!-- My Routines -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between px-1">
            <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">ตารางเวทของคุณ</div>
            <button type="button" onclick="PanHoonWorkout.openRoutineEditor()" class="px-2.5 py-1 rounded-lg bg-zinc-900 border border-sky-500/30 text-[11px] font-medium text-sky-400 flex items-center gap-1">
              <i class="ph-bold ph-plus"></i> สร้างตารางใหม่
            </button>
          </div>
          <div class="space-y-2">
            ${routines.map((rt) => `
              <div class="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="text-xs font-semibold text-white truncate">${escHtml(rt.name)}</div>
                  <div class="flex items-center gap-1.5 flex-shrink-0">
                    <button type="button" onclick="PanHoonWorkout.openRoutineEditor('${escHtml(rt.id)}')" title="แก้ไขท่าในตาราง" class="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300 hover:text-sky-400 text-[11px] font-medium flex items-center gap-1">
                      <i class="ph-bold ph-pencil-simple"></i> แก้ไข
                    </button>
                    <button type="button" onclick="PanHoonWorkout.startWorkout('${escHtml(rt.id)}')" class="px-3 py-1.5 rounded-lg bg-sky-500 text-zinc-950 text-[11px] font-semibold">เริ่มเล่น</button>
                    <button type="button" onclick="PanHoonWorkout.deleteRoutine('${escHtml(rt.id)}')" aria-label="ลบตาราง" class="p-1.5 rounded-lg bg-zinc-950 text-slate-400 hover:text-rose-400 text-xs"><i class="ph-bold ph-trash"></i></button>
                  </div>
                </div>
                <div class="text-[11px] text-slate-400 truncate">${(rt.exercises || []).map((e) => escHtml(e.name)).join(' · ')}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Recent Workout History -->
        <div class="space-y-2.5">
          <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1">ประวัติการเวทล่าสุด</div>
          ${workouts.length === 0
            ? '<div class="p-5 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center text-xs text-slate-500">ยังไม่มีประวัติการฝึก กดเริ่มเล่นจากตารางด้านบนได้เลย</div>'
            : `<div class="space-y-2.5">
                ${workouts.slice(0, 15).map((w) => `
                  <div class="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <div class="text-xs font-semibold text-white flex items-center gap-1.5">
                          <span>${escHtml(w.name)}</span>
                          ${w.prCount > 0 ? `<span class="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[10px]">PR ×${w.prCount}</span>` : ''}
                        </div>
                        <div class="text-[11px] text-slate-400 mt-0.5 tabular-nums">${escHtml(w.date)} · ${Math.round((w.durationSec || 0) / 60)} นาที · ${w.totalSets || 0} เซต · ${(w.totalVolume || 0).toLocaleString()} kg</div>
                      </div>
                      <div class="flex items-center gap-1">
                        <button type="button" onclick="PanHoonWorkout.saveAsRoutine('${escHtml(w.id)}')" title="เซฟเป็นตารางไว้ใช้ซ้ำ" class="p-1.5 rounded-lg bg-zinc-950 text-slate-400 hover:text-sky-400 text-xs"><i class="ph-bold ph-bookmark-simple"></i></button>
                        <button type="button" onclick="PanHoonWorkout.deleteWorkout('${escHtml(w.id)}')" title="ลบ" class="p-1.5 rounded-lg bg-zinc-950 text-slate-400 hover:text-rose-400 text-xs"><i class="ph-bold ph-trash"></i></button>
                      </div>
                    </div>
                    <div class="text-[11px] text-slate-400 space-y-0.5">
                      ${(w.exercises || []).map((ex) => {
                        const mode = ex.mode || getTrackingModeFor(ex);
                        const sets = ex.sets || [];
                        if (mode === 'duration_sec') {
                          const maxSec = sets.reduce((m, s) => Math.max(m, Number(s.reps) || 0), 0);
                          return `<div>• ${escHtml(ex.name)} (${sets.length} เซต · สูงสุด ${maxSec} วิ)</div>`;
                        }
                        if (mode === 'cardio_min') {
                          const minSum = sets.reduce((m, s) => m + (Number(s.reps) || 0), 0);
                          return `<div>• ${escHtml(ex.name)} (${minSum} นาที)</div>`;
                        }
                        const maxSet = sets.reduce((best, s) => (Number(s.kg) || 0) > (Number(best.kg) || 0) ? s : best, { kg: 0, reps: 0 });
                        const detail = mode === 'bodyweight_reps' && Number(maxSet.kg) === 0
                          ? `สูงสุด ${maxSet.reps} ครั้ง`
                          : `สูงสุด ${maxSet.kg}kg×${maxSet.reps}`;
                        return `<div>• ${escHtml(ex.name)} (${sets.length} เซต · ${detail})${ex.isPR ? ' <span class="text-amber-400 font-medium">PR</span>' : ''}</div>`;
                      }).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      </div>
    `;
  }

  const api = {
    KEY_WORKOUTS,
    KEY_ROUTINES,
    KEY_CUSTOM_EX,
    KEY_EX_NOTES,
    SET_TYPE_ORDER,
    getTrackingMode,
    cycleSetType,
    formatSetBadge,
    calcBarbellPlates,
    calcEpley1RM,
    renderWorkoutView,
    startWorkout,
    updateActiveName,
    addSet,
    removeSet,
    removeExercise,
    updateSetField,
    cycleSetTypeAt,
    applyPreviousSet,
    applyAllPreviousSets,
    toggleSetDone,
    cancelWorkout,
    finishWorkout,
    saveAsRoutine: saveFinishedAsRoutine,
    openRoutineEditor,
    closeRoutineEditor,
    updateEditingRoutineName,
    adjustRoutineExSets,
    moveRoutineEx,
    removeRoutineEx,
    saveEditedRoutine,
    toggleCue,
    toggleNote,
    setExerciseNote,
    deleteWorkout,
    deleteRoutine,
    openPicker: openExercisePicker,
    openSwapPicker,
    closePicker: closeExercisePicker,
    setPickerMuscle,
    renderPicker: renderExercisePicker,
    pickExercise,
    addCustomExercise,
    openPlateCalc,
    closePlateCalc,
    setPlateCalcTarget,
    adjustPlateCalcTarget,
    setPlateCalcBar,
    applyPlateCalcToSet,
    setDefaultRest: (s) => { setDefaultRestSec(s); renderWorkoutView(); },
    adjustRest: adjustRestTimer,
    stopRest: stopRestTimer
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonWorkout = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
