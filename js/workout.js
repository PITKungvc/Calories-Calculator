// PanHoon (ปั้นหุ่น) — Built-in Workout Tracker (Hevy-Lite Phase 1)
// รองรับ Routine, จด kg x reps, Previous Set, Rest Timer + Native iOS Notification, PR Detection และ Supabase Sync
(function (root) {
  'use strict';

  const KEY_WORKOUTS = 'calsnap_v1_workouts';
  const KEY_ROUTINES = 'calsnap_v1_routines';
  const KEY_CUSTOM_EX = 'calsnap_v1_custom_exercises';
  const KEY_ACTIVE = 'calsnap_v1_active_workout';
  const KEY_REST_DEFAULT = 'calsnap_v1_rest_sec';

  let elapsedInterval = null;
  let restInterval = null;
  let demoAnimInterval = null;
  let restEndAt = 0;
  let pickerMode = 'active'; // 'active' | 'routine'
  let pickerMuscle = 'all';
  let editingRoutine = null; // draft routine object while editing
  let expandedCueIds = {};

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

  // Epley 1RM formula for PR detection
  function calcEpley1RM(kg, reps) {
    const w = Number(kg) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  // Find previous sets for an exercise from the most recent completed workout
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

  // Find historical best 1RM for PR check
  function getHistoricalBest1RM(exerciseId) {
    const history = loadWorkouts();
    let best = 0;
    history.forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        if (ex.id !== exerciseId) return;
        (ex.sets || []).forEach((s) => {
          if (s.done !== false) {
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
            sets.push({ kg: p ? p.kg : '', reps: p ? p.reps : '', done: false });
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
    sets.push({ kg: last ? last.kg : '', reps: last ? last.reps : '', done: false });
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

  function cancelWorkout() {
    if (!confirm('ยกเลิกการฝึกครั้งนี้ใช่หรือไม่? ข้อมูลที่จดไว้จะไม่ถูกบันทึก')) return;
    stopRestTimer();
    clearInterval(elapsedInterval);
    saveActive(null);
    renderWorkoutView();
  }

  function finishWorkout() {
    const active = loadActive();
    if (!active) return;

    const cleanedExercises = (active.exercises || [])
      .map((ex) => ({
        ...ex,
        sets: (ex.sets || []).filter((s) => s.done || (Number(s.kg) > 0 && Number(s.reps) > 0))
      }))
      .filter((ex) => ex.sets.length > 0);

    if (cleanedExercises.length === 0) {
      toast('กรุณาติ๊กถูกหรือกรอกอย่างน้อย 1 เซตก่อนจบการฝึก');
      return;
    }

    let totalVolume = 0;
    let totalSets = 0;
    let prCount = 0;

    cleanedExercises.forEach((ex) => {
      const prevBest = getHistoricalBest1RM(ex.id);
      let sessionBest = 0;
      ex.sets.forEach((s) => {
        const kg = Number(s.kg) || 0;
        const reps = Number(s.reps) || 0;
        totalVolume += kg * reps;
        totalSets += 1;
        const rm = calcEpley1RM(kg, reps);
        if (rm > sessionBest) sessionBest = rm;
      });
      if (prevBest > 0 && sessionBest > prevBest) {
        ex.isPR = true;
        prCount++;
      }
    });

    const durationSec = Math.max(60, Math.round((Date.now() - active.startedAt) / 1000));
    const estBurnKcal = Math.round((durationSec / 60) * 5.2); // ~5.2 kcal/min strength training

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

  function deleteWorkout(workoutId) {
    if (!confirm('ลบประวัติการฝึกนี้ใช่หรือไม่?')) return;
    saveWorkouts(loadWorkouts().filter((w) => w.id !== workoutId));
    renderWorkoutView();
  }

  function deleteRoutine(routineId) {
    if (!confirm('ลบตารางเวทนี้ใช่หรือไม่?')) return;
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
    pickerMuscle = 'all';
    const search = document.getElementById('workoutExSearch');
    if (search) search.value = '';
    renderExercisePicker();
    document.getElementById('exercisePickerModal')?.classList.remove('hidden');
  }

  function closeExercisePicker() {
    document.getElementById('exercisePickerModal')?.classList.add('hidden');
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
        <button type="button" onclick="PanHoonWorkout.setPickerMuscle('${g.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${pickerMuscle === g.id ? 'bg-brand-500 text-zinc-950' : 'bg-zinc-950 border border-zinc-800 text-slate-400'}">${g.label}</button>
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
                  <button type="button" onclick="PanHoonWorkout.toggleCue('pk_${ex.id}')" class="w-11 h-11 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 flex-shrink-0 flex items-center justify-center" title="แตะดูท่าสาธิต">
                    ${imgs ? `<img src="${imgs.start}" alt="" loading="lazy" class="w-full h-full object-cover">` : `<i class="ph-bold ph-barbell text-slate-500"></i>`}
                  </button>
                  <button type="button" onclick="PanHoonWorkout.pickExercise('${ex.id}')" class="flex-1 min-w-0 text-left">
                    <div class="text-xs font-medium text-white truncate">${ex.name}</div>
                    <div class="text-[10px] text-slate-400">${ex.th || ''} · ${ex.eq || 'Custom'}</div>
                  </button>
                  <div class="flex items-center gap-1.5 flex-shrink-0">
                    <button type="button" onclick="PanHoonWorkout.toggleCue('pk_${ex.id}')" title="ดูท่าสาธิตและวิธีเล่น" class="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 ${showCue ? 'text-brand-400 border-brand-500/40' : 'text-slate-400'} text-xs flex items-center justify-center">
                      <i class="ph-bold ph-play-circle"></i>
                    </button>
                    <button type="button" onclick="PanHoonWorkout.pickExercise('${ex.id}')" class="w-7 h-7 rounded-lg bg-brand-500/15 border border-brand-500/30 text-brand-400 text-xs flex items-center justify-center">
                      <i class="ph-bold ph-plus"></i>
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
      ? prev.map((p) => ({ kg: p.kg, reps: p.reps, done: false }))
      : [{ kg: '', reps: '', done: false }, { kg: '', reps: '', done: false }, { kg: '', reps: '', done: false }];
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

    // Routine Editor Screen (แก้ตารางเวทก่อนเริ่มเล่น)
    if (editingRoutine) {
      const lib = getLib();
      container.innerHTML = `
        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-brand-400 flex items-center gap-1.5">
                <i class="ph-bold ph-pencil-simple"></i> แก้ไขตารางเวท
              </span>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="PanHoonWorkout.closeRoutineEditor()" class="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 text-xs">ยกเลิก</button>
                <button type="button" onclick="PanHoonWorkout.saveEditedRoutine()" class="px-3 py-1.5 rounded-lg bg-brand-500 text-zinc-950 text-xs font-semibold">บันทึกตาราง</button>
              </div>
            </div>
            <div>
              <label class="text-[11px] text-slate-400 block mb-1">ชื่อตารางเวท</label>
              <input type="text" value="${editingRoutine.name.replace(/"/g, '&quot;')}" oninput="PanHoonWorkout.updateEditingRoutineName(this.value)" class="w-full p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white font-medium outline-none focus:border-brand-500">
            </div>
          </div>

          <div class="space-y-2">
            <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1">ท่าในตาราง (${editingRoutine.exercises.length} ท่า)</div>
            ${editingRoutine.exercises.length === 0
              ? '<div class="p-5 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center text-xs text-slate-500">ยังไม่มีท่าในตาราง กด "+ เพิ่มท่าจากโมเดล" ด้านล่างได้เลย</div>'
              : editingRoutine.exercises.map((ex, idx) => {
                  const fullEx = getAllExercises().find((e) => e.id === ex.id) || ex;
                  const cue = typeof lib.getCueForExercise === 'function' ? lib.getCueForExercise(fullEx) : '';
                  const showCue = !!expandedCueIds['rt_' + ex.id];
                  return `
                    <div class="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-xs font-semibold text-white truncate">${idx + 1}. ${ex.name}</div>
                          <div class="text-[10px] text-slate-400">${fullEx.th || ''}</div>
                        </div>
                        <div class="flex items-center gap-1 flex-shrink-0">
                          <button type="button" onclick="PanHoonWorkout.toggleCue('rt_${ex.id}')" title="วิธีเล่นที่ถูกต้อง" class="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 hover:text-brand-400 text-xs flex items-center justify-center"><i class="ph-bold ph-info"></i></button>
                          <button type="button" onclick="PanHoonWorkout.moveRoutineEx(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 disabled:opacity-30 text-xs flex items-center justify-center"><i class="ph-bold ph-arrow-up"></i></button>
                          <button type="button" onclick="PanHoonWorkout.moveRoutineEx(${idx}, 1)" ${idx === editingRoutine.exercises.length - 1 ? 'disabled' : ''} class="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-400 disabled:opacity-30 text-xs flex items-center justify-center"><i class="ph-bold ph-arrow-down"></i></button>
                          <button type="button" onclick="PanHoonWorkout.removeRoutineEx(${idx})" class="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 text-rose-400 text-xs flex items-center justify-center"><i class="ph-bold ph-trash"></i></button>
                        </div>
                      </div>
                      <div class="flex items-center justify-between text-[11px] pt-1 border-t border-zinc-800/60">
                        <span class="text-slate-400">จำนวนเซตเริ่มต้น</span>
                        <div class="flex items-center gap-2">
                          <button type="button" onclick="PanHoonWorkout.adjustRoutineExSets(${idx}, -1)" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300 flex items-center justify-center font-bold">-</button>
                          <span class="font-semibold text-white w-12 text-center">${ex.defaultSets || 3} เซต</span>
                          <button type="button" onclick="PanHoonWorkout.adjustRoutineExSets(${idx}, 1)" class="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300 flex items-center justify-center font-bold">+</button>
                        </div>
                      </div>
                      ${showCue && typeof lib.renderExerciseDemoBox === 'function' ? lib.renderExerciseDemoBox(fullEx) : ''}
                    </div>
                  `;
                }).join('')
            }
          </div>

          <button type="button" onclick="PanHoonWorkout.openPicker('routine')" class="w-full py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-brand-400 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i class="ph-bold ph-plus-circle text-base"></i> เพิ่มท่าจากโมเดลกล้ามเนื้อ
          </button>
        </div>
      `;
      return;
    }

    if (active) {
      const restSec = getDefaultRestSec();
      container.innerHTML = `
        <div class="space-y-4">
          <!-- Active Workout Header -->
          <div class="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <input type="text" value="${active.name.replace(/"/g, '&quot;')}" oninput="PanHoonWorkout.updateActiveName(this.value)" class="flex-1 min-w-0 bg-transparent text-base font-semibold text-white outline-none border-b border-transparent focus:border-brand-500">
              <span id="activeWorkoutElapsed" class="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-400 text-xs font-mono font-semibold">${formatDuration((Date.now() - active.startedAt) / 1000)}</span>
            </div>
            <div class="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <div class="flex items-center gap-1.5">
                <span>พักระหว่างเซต:</span>
                ${[60, 90, 120].map((s) => `
                  <button type="button" onclick="PanHoonWorkout.setDefaultRest(${s})" class="px-2 py-0.5 rounded-md ${restSec === s ? 'bg-brand-500 text-zinc-950 font-semibold' : 'bg-zinc-950 border border-zinc-800 text-slate-400'}">${s}s</button>
                `).join('')}
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="PanHoonWorkout.cancelWorkout()" class="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-rose-400 font-medium">ยกเลิก</button>
                <button type="button" onclick="PanHoonWorkout.finishWorkout()" class="px-3 py-1.5 rounded-lg bg-brand-500 text-zinc-950 font-semibold">จบการฝึก</button>
              </div>
            </div>
          </div>

          <!-- Rest Timer Bar -->
          <div id="workoutRestBar" class="${restEndAt ? '' : 'hidden'} p-3 rounded-2xl bg-brand-500/15 border border-brand-500/40 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-brand-400">
              <i class="ph-bold ph-timer text-lg"></i>
              <span class="text-xs font-medium">เวลาพัก</span>
              <span id="workoutRestText" class="text-base font-mono font-semibold">01:30</span>
            </div>
            <div class="flex items-center gap-1.5 text-[11px]">
              <button type="button" onclick="PanHoonWorkout.adjustRest(-15)" class="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300">-15s</button>
              <button type="button" onclick="PanHoonWorkout.adjustRest(15)" class="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300">+15s</button>
              <button type="button" onclick="PanHoonWorkout.stopRest()" class="px-2.5 py-1 rounded-lg bg-brand-500 text-zinc-950 font-semibold">ข้าม</button>
            </div>
          </div>

          <!-- Exercises -->
          <div class="space-y-3">
            ${active.exercises.length === 0
              ? '<div class="p-6 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center text-xs text-slate-400">ยังไม่มีท่าออกกำลังกาย กด "+ เพิ่มท่า" ด้านล่างได้เลย</div>'
              : active.exercises.map((ex, exIdx) => {
                  const prev = getPreviousSets(ex.id);
                  return `
                    <div class="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                          ${(() => { const im = getLib().getExerciseImages?.(ex); return im ? `<button type="button" onclick="PanHoonWorkout.toggleCue('ac_${ex.id}')" class="w-9 h-9 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 flex-shrink-0"><img src="${im.start}" alt="" loading="lazy" class="w-full h-full object-cover"></button>` : ''; })()}
                          <div class="text-sm font-semibold text-brand-400 truncate">${ex.name}</div>
                        </div>
                        <div class="flex items-center gap-1 flex-shrink-0">
                          <button type="button" onclick="PanHoonWorkout.toggleCue('ac_${ex.id}')" title="ดูท่าสาธิตและวิธีเล่น" class="p-1.5 text-slate-400 hover:text-brand-400 text-sm"><i class="ph-bold ph-play-circle"></i></button>
                          <button type="button" onclick="PanHoonWorkout.removeExercise(${exIdx})" class="p-1.5 text-slate-500 hover:text-rose-400 text-sm"><i class="ph-bold ph-trash"></i></button>
                        </div>
                      </div>
                      ${expandedCueIds['ac_' + ex.id] ? getLib().renderExerciseDemoBox(getAllExercises().find(e => e.id === ex.id) || ex) : ''}
                      <div class="grid grid-cols-12 gap-1.5 text-[10px] text-slate-500 text-center font-medium px-1">
                        <div class="col-span-1">เซต</div>
                        <div class="col-span-3">รอบก่อน</div>
                        <div class="col-span-3">kg</div>
                        <div class="col-span-3">ครั้ง</div>
                        <div class="col-span-2">จบ</div>
                      </div>
                      <div class="space-y-1.5">
                        ${ex.sets.map((s, sIdx) => {
                          const p = prev[sIdx];
                          const prevTxt = p ? `${p.kg}×${p.reps}` : '-';
                          return `
                            <div class="grid grid-cols-12 gap-1.5 items-center text-xs p-1 rounded-xl ${s.done ? 'bg-brand-500/10' : ''}">
                              <div class="col-span-1 text-center font-semibold text-slate-400">${sIdx + 1}</div>
                              <div class="col-span-3 text-center text-[11px] text-slate-500">${prevTxt}</div>
                              <div class="col-span-3">
                                <input type="number" step="0.5" inputmode="decimal" value="${s.kg}" placeholder="0" onchange="PanHoonWorkout.updateSetField(${exIdx},${sIdx},'kg',this.value)" class="w-full py-1.5 px-1 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-white text-xs outline-none focus:border-brand-500">
                              </div>
                              <div class="col-span-3">
                                <input type="number" inputmode="numeric" value="${s.reps}" placeholder="0" onchange="PanHoonWorkout.updateSetField(${exIdx},${sIdx},'reps',this.value)" class="w-full py-1.5 px-1 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-white text-xs outline-none focus:border-brand-500">
                              </div>
                              <div class="col-span-2 flex items-center justify-center gap-1">
                                <button type="button" onclick="PanHoonWorkout.toggleSetDone(${exIdx},${sIdx})" class="w-8 h-8 rounded-lg flex items-center justify-center ${s.done ? 'bg-brand-500 text-zinc-950' : 'bg-zinc-950 border border-zinc-800 text-slate-400'}">
                                  <i class="ph-bold ph-check"></i>
                                </button>
                              </div>
                            </div>
                          `;
                        }).join('')}
                      </div>
                      <div class="flex items-center justify-between pt-1">
                        <button type="button" onclick="PanHoonWorkout.addSet(${exIdx})" class="text-[11px] font-medium text-brand-400 flex items-center gap-1">
                          <i class="ph-bold ph-plus"></i> เพิ่มเซต
                        </button>
                        ${ex.sets.length > 1 ? `<button type="button" onclick="PanHoonWorkout.removeSet(${exIdx},${ex.sets.length - 1})" class="text-[11px] text-slate-500 hover:text-rose-400">ลบเซตสุดท้าย</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')
            }
          </div>

          <button type="button" onclick="PanHoonWorkout.openPicker('active')" class="w-full py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-brand-400 text-xs font-semibold flex items-center justify-center gap-1.5">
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

    // Idle Workout Hub: Summary + Routines + History
    const workouts = loadWorkouts();
    const routines = loadRoutines();
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoStr = typeof root.getLocalDateString === 'function' ? root.getLocalDateString(weekAgo) : todayStr();
    const weekWorkouts = workouts.filter((w) => w.date >= weekAgoStr);
    const weekVolume = weekWorkouts.reduce((s, w) => s + (Number(w.totalVolume) || 0), 0);
    const weekBurn = weekWorkouts.reduce((s, w) => s + (Number(w.estBurnKcal) || 0), 0);

    // Weekly Muscle Distribution Heatmap (สไตล์ Hevy)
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
        <!-- Weekly Workout Summary + Hevy-Style Muscle Heatmap -->
        <div class="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-semibold text-white flex items-center gap-1.5">
              <i class="ph-bold ph-barbell text-brand-400 text-base"></i> สรุปเวท 7 วันล่าสุด
            </div>
            <span class="text-[11px] text-brand-400 font-medium">${weekWorkouts.length} ครั้ง</span>
          </div>
          ${weeklyMapHtml}
          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <div class="text-[10px] text-slate-400">จำนวนครั้ง</div>
              <div class="text-sm font-semibold text-white mt-0.5">${weekWorkouts.length} วัน</div>
            </div>
            <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <div class="text-[10px] text-slate-400">น้ำหนักยกรวม</div>
              <div class="text-sm font-semibold text-brand-400 mt-0.5">${weekVolume.toLocaleString()} kg</div>
            </div>
            <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <div class="text-[10px] text-slate-400">เบิร์นโดยประมาณ</div>
              <div class="text-sm font-semibold text-amber-400 mt-0.5">~${weekBurn} kcal</div>
            </div>
          </div>
          <button type="button" onclick="PanHoonWorkout.startWorkout()" class="w-full py-3 rounded-xl bg-brand-500 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5">
            <i class="ph-bold ph-play-fill"></i> เริ่มเล่นเวทแบบอิสระ
          </button>
        </div>

        <!-- My Routines -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between px-1">
            <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">ตารางเวทของคุณ</div>
            <button type="button" onclick="PanHoonWorkout.openRoutineEditor()" class="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-medium text-brand-400 flex items-center gap-1">
              <i class="ph-bold ph-plus"></i> สร้างตารางใหม่
            </button>
          </div>
          <div class="space-y-2">
            ${routines.map((rt) => `
              <div class="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="text-xs font-semibold text-white truncate">${rt.name}</div>
                  <div class="flex items-center gap-1.5 flex-shrink-0">
                    <button type="button" onclick="PanHoonWorkout.openRoutineEditor('${rt.id}')" title="แก้ไขท่าในตาราง" class="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-slate-300 hover:text-brand-400 text-[11px] font-medium flex items-center gap-1">
                      <i class="ph-bold ph-pencil-simple"></i> แก้ไข
                    </button>
                    <button type="button" onclick="PanHoonWorkout.startWorkout('${rt.id}')" class="px-3 py-1.5 rounded-lg bg-brand-500 text-zinc-950 text-[11px] font-semibold">เริ่มเล่น</button>
                    <button type="button" onclick="PanHoonWorkout.deleteRoutine('${rt.id}')" class="p-1.5 rounded-lg bg-zinc-950 text-slate-400 hover:text-rose-400 text-xs"><i class="ph-bold ph-trash"></i></button>
                  </div>
                </div>
                <div class="text-[11px] text-slate-400 truncate">${(rt.exercises || []).map((e) => e.name).join(' · ')}</div>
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
                          <span>${w.name}</span>
                          ${w.prCount > 0 ? `<span class="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[10px]">PR ×${w.prCount}</span>` : ''}
                        </div>
                        <div class="text-[11px] text-slate-400 mt-0.5">${w.date} · ${Math.round((w.durationSec || 0) / 60)} นาที · ${w.totalSets || 0} เซต · ${(w.totalVolume || 0).toLocaleString()} kg</div>
                      </div>
                      <div class="flex items-center gap-1">
                        <button type="button" onclick="PanHoonWorkout.saveAsRoutine('${w.id}')" title="เซฟเป็นตารางไว้ใช้ซ้ำ" class="p-1.5 rounded-lg bg-zinc-950 text-slate-400 hover:text-brand-400 text-xs"><i class="ph-bold ph-bookmark-simple"></i></button>
                        <button type="button" onclick="PanHoonWorkout.deleteWorkout('${w.id}')" title="ลบ" class="p-1.5 rounded-lg bg-zinc-950 text-slate-400 hover:text-rose-400 text-xs"><i class="ph-bold ph-trash"></i></button>
                      </div>
                    </div>
                    <div class="text-[11px] text-slate-400 space-y-0.5">
                      ${(w.exercises || []).map((ex) => {
                        const maxSet = (ex.sets || []).reduce((best, s) => (Number(s.kg) || 0) > (Number(best.kg) || 0) ? s : best, { kg: 0, reps: 0 });
                        return `<div>• ${ex.name} (${(ex.sets || []).length} เซต · สูงสุด ${maxSet.kg}kg×${maxSet.reps})${ex.isPR ? ' <span class="text-amber-400 font-medium">PR</span>' : ''}</div>`;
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
    calcEpley1RM,
    renderWorkoutView,
    startWorkout,
    updateActiveName,
    addSet,
    removeSet,
    removeExercise,
    updateSetField,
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
    deleteWorkout,
    deleteRoutine,
    openPicker: openExercisePicker,
    closePicker: closeExercisePicker,
    setPickerMuscle,
    renderPicker: renderExercisePicker,
    pickExercise,
    addCustomExercise,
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
