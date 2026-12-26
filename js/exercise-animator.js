// PanHoon (ปั้นหุ่น) — Animated Exercise Demo Engine (Hevy-style Articulated SVG Rig)
// 100% Client-side, Offline-ready, 60fps smooth interpolation with peak-contraction muscle glow
(function (root) {
  'use strict';

  const EX_TO_PRESET = {
    bench_press_bb: 'bench_flat',
    flat_press_db: 'bench_flat',
    chest_press_machine: 'bench_flat',
    incline_bench_db: 'bench_incline',
    incline_bench_bb: 'bench_incline',
    pec_deck: 'fly_front',
    cable_fly: 'fly_front',
    dips_chest: 'dips',
    push_up: 'push_up',

    lat_pulldown: 'pulldown_front',
    pull_up: 'pulldown_front',
    seated_cable_row: 'row_seated',
    tbar_row: 'row_seated',
    face_pull: 'row_seated',
    barbell_row: 'row_bent',
    dumbbell_row: 'row_bent',
    deadlift_bb: 'deadlift',
    straight_arm_pulldown: 'straight_pulldown',

    squat_bb: 'squat',
    hack_squat: 'squat',
    leg_press: 'squat',
    bulgarian_split_squat: 'lunge',
    lunges_db: 'lunge',
    rdl_bb: 'deadlift',
    rdl_db: 'deadlift',
    leg_extension: 'leg_ext',
    leg_curl: 'leg_curl',
    hip_thrust: 'hip_thrust',
    calf_raise: 'calf_raise',

    ohp_db: 'ohp_front',
    ohp_bb: 'ohp_front',
    shoulder_press_machine: 'ohp_front',
    lateral_raise_db: 'lateral_raise',
    lateral_raise_cable: 'lateral_raise',
    rear_delt_fly: 'lateral_raise',
    front_raise: 'front_raise',

    bicep_curl_db: 'bicep_curl',
    bicep_curl_bb: 'bicep_curl',
    hammer_curl: 'bicep_curl',
    incline_curl: 'bicep_curl',
    preacher_curl: 'bicep_curl',
    tricep_pushdown: 'tricep_pushdown',
    overhead_tricep_ext: 'tricep_overhead',
    skull_crusher: 'tricep_overhead',

    cable_crunch: 'core_crunch',
    ab_wheel: 'core_crunch',
    hanging_leg_raise: 'leg_raise',
    plank: 'plank',

    incline_walk: 'cardio_run',
    running: 'cardio_run',
    cycling: 'cardio_run'
  };

  const MUSCLE_FALLBACK_PRESET = {
    chest: 'bench_flat',
    back: 'row_seated',
    legs: 'squat',
    shoulders: 'ohp_front',
    arms: 'bicep_curl',
    core: 'core_crunch',
    cardio: 'cardio_run'
  };

  // Joint coordinate space: viewBox 0 0 220 150
  // Side-view rig keys: head, neck, sh, el, ha, hip, kn, an (+ optional kn2, an2, el2, ha2)
  // Front-view rig keys: head, neck, lSh, lEl, lHa, rSh, rEl, rHa, hip, lKn, lAn, rKn, rAn
  const PRESETS = {
    bench_flat: {
      view: 'side',
      eq: 'bench_flat',
      glow: 'chest',
      periodMs: 2400,
      phaseLabel: ['ลดบาร์ลงแตะอก', 'ดันขึ้นโฟกัสอบ'],
      a: { head: [54, 84], neck: [68, 86], sh: [78, 88], el: [78, 108], ha: [84, 80], hip: [128, 92], kn: [158, 94], an: [160, 128] },
      b: { head: [54, 84], neck: [68, 86], sh: [78, 88], el: [80, 64], ha: [82, 40], hip: [128, 92], kn: [158, 94], an: [160, 128] }
    },
    bench_incline: {
      view: 'side',
      eq: 'bench_incline',
      glow: 'chest',
      periodMs: 2400,
      phaseLabel: ['ลดลงข้างอกบน', 'ดันเฉียงขึ้น'],
      a: { head: [64, 58], neck: [75, 68], sh: [83, 75], el: [76, 95], ha: [92, 74], hip: [122, 102], kn: [154, 100], an: [158, 130] },
      b: { head: [64, 58], neck: [75, 68], sh: [83, 75], el: [92, 54], ha: [100, 32], hip: [122, 102], kn: [154, 100], an: [158, 130] }
    },
    fly_front: {
      view: 'front',
      eq: 'fly',
      glow: 'chest',
      periodMs: 2500,
      phaseLabel: ['กางแขนยืดอก', 'หนีบอกค้าง 1 วิ'],
      a: { head: [110, 30], neck: [110, 44], lSh: [92, 50], lEl: [62, 56], lHa: [42, 52], rSh: [128, 50], rEl: [158, 56], rHa: [178, 52], hip: [110, 86], lKn: [98, 112], lAn: [96, 136], rKn: [122, 112], rAn: [124, 136] },
      b: { head: [110, 30], neck: [110, 44], lSh: [92, 50], lEl: [88, 60], lHa: [104, 58], rSh: [128, 50], rEl: [132, 60], rHa: [116, 58], hip: [110, 86], lKn: [98, 112], lAn: [96, 136], rKn: [122, 112], rAn: [124, 136] }
    },
    dips: {
      view: 'side',
      eq: 'dips',
      glow: 'chest',
      periodMs: 2400,
      phaseLabel: ['ย่อตัวลงลึกพอดี', 'ดันตัวขึ้น'],
      a: { head: [116, 56], neck: [110, 66], sh: [106, 72], el: [86, 62], ha: [98, 82], hip: [96, 104], kn: [104, 124], an: [92, 134] },
      b: { head: [112, 30], neck: [106, 40], sh: [104, 46], el: [100, 65], ha: [98, 82], hip: [98, 78], kn: [106, 102], an: [96, 114] }
    },
    push_up: {
      view: 'side',
      eq: 'floor',
      glow: 'chest',
      periodMs: 2200,
      phaseLabel: ['ลดอกใกล้พื้น', 'ดันตัวขึ้นตรง'],
      a: { head: [164, 104], neck: [150, 108], sh: [142, 110], el: [128, 100], ha: [142, 128], hip: [94, 114], kn: [64, 120], an: [38, 126] },
      b: { head: [162, 74], neck: [148, 80], sh: [142, 84], el: [142, 106], ha: [142, 128], hip: [96, 98], kn: [66, 112], an: [38, 126] }
    },
    pulldown_front: {
      view: 'front',
      eq: 'pulldown',
      glow: 'back',
      periodMs: 2500,
      phaseLabel: ['เหยียดแขนยืดปีก', 'ดึงศอกลงบีบหลัง'],
      a: { head: [110, 44], neck: [110, 56], lSh: [92, 60], lEl: [76, 38], lHa: [68, 18], rSh: [128, 60], rEl: [144, 38], rHa: [152, 18], hip: [110, 96], lKn: [92, 106], lAn: [92, 134], rKn: [128, 106], rAn: [128, 134] },
      b: { head: [110, 44], neck: [110, 56], lSh: [92, 60], lEl: [72, 80], lHa: [76, 56], rSh: [128, 60], rEl: [148, 80], rHa: [144, 56], hip: [110, 96], lKn: [92, 106], lAn: [92, 134], rKn: [128, 106], rAn: [128, 134] }
    },
    row_seated: {
      view: 'side',
      eq: 'cable_row',
      glow: 'back',
      periodMs: 2400,
      phaseLabel: ['ผ่อนแขนยืดหลัง', 'ดึงศอกบีบสะบัก'],
      a: { head: [88, 46], neck: [84, 58], sh: [84, 66], el: [114, 72], ha: [142, 76], hip: [78, 102], kn: [116, 104], an: [152, 110] },
      b: { head: [76, 44], neck: [76, 56], sh: [76, 64], el: [54, 78], ha: [86, 84], hip: [78, 102], kn: [116, 104], an: [152, 110] }
    },
    row_bent: {
      view: 'side',
      eq: 'barbell_low',
      glow: 'back',
      periodMs: 2300,
      phaseLabel: ['ผ่อนบาร์ลงคุมจังหวะ', 'ดึงเข้าหาท้องล่าง'],
      a: { head: [146, 54], neck: [134, 62], sh: [128, 68], el: [130, 94], ha: [130, 116], hip: [86, 80], kn: [96, 106], an: [90, 132] },
      b: { head: [146, 54], neck: [134, 62], sh: [128, 68], el: [104, 60], ha: [110, 86], hip: [86, 80], kn: [96, 106], an: [90, 132] }
    },
    deadlift: {
      view: 'side',
      eq: 'barbell_low',
      glow: 'legs',
      periodMs: 2600,
      phaseLabel: ['พับสะโพกหลังตรง', 'ดันสะโพกยืนตรง'],
      a: { head: [148, 58], neck: [136, 66], sh: [130, 72], el: [130, 96], ha: [130, 120], hip: [82, 82], kn: [104, 106], an: [102, 132] },
      b: { head: [104, 24], neck: [104, 36], sh: [104, 44], el: [106, 68], ha: [110, 90], hip: [102, 78], kn: [104, 106], an: [102, 132] }
    },
    straight_pulldown: {
      view: 'side',
      eq: 'cable_high',
      glow: 'back',
      periodMs: 2400,
      phaseLabel: ['ยกแขนยืดปีกหลัง', 'กดแขนตรงลงหาขา'],
      a: { head: [90, 34], neck: [86, 46], sh: [84, 52], el: [116, 42], ha: [146, 36], hip: [76, 84], kn: [84, 108], an: [80, 132] },
      b: { head: [90, 34], neck: [86, 46], sh: [84, 52], el: [96, 76], ha: [102, 98], hip: [76, 84], kn: [84, 108], an: [80, 132] }
    },
    squat: {
      view: 'side',
      eq: 'squat_bar',
      glow: 'legs',
      periodMs: 2500,
      phaseLabel: ['ย่อลงต้นขาขนานพื้น', 'ดันจากส้นเท้ายืนขึ้น'],
      a: { head: [106, 24], neck: [104, 36], sh: [102, 42], el: [92, 56], ha: [100, 38], hip: [100, 78], kn: [106, 106], an: [102, 132] },
      b: { head: [116, 54], neck: [108, 66], sh: [104, 70], el: [94, 84], ha: [102, 66], hip: [74, 98], kn: [116, 100], an: [102, 132] }
    },
    lunge: {
      view: 'side',
      eq: 'dumbbell',
      glow: 'legs',
      periodMs: 2500,
      phaseLabel: ['ย่อเข่าหลังใกล้พื้น', 'ดันขึ้นจากขาหน้า'],
      a: { head: [112, 26], neck: [112, 38], sh: [112, 44], el: [112, 68], ha: [114, 88], hip: [110, 78], kn: [130, 104], an: [134, 132], kn2: [92, 104], an2: [76, 130] },
      b: { head: [116, 46], neck: [116, 58], sh: [116, 64], el: [116, 88], ha: [118, 108], hip: [110, 98], kn: [138, 100], an: [134, 132], kn2: [88, 126], an2: [66, 128] }
    },
    leg_ext: {
      view: 'side',
      eq: 'chair',
      glow: 'legs',
      periodMs: 2300,
      phaseLabel: ['พับขากลับช้าๆ', 'เตะหน้าขาค้าง 1 วิ'],
      a: { head: [76, 36], neck: [76, 48], sh: [76, 54], el: [80, 76], ha: [88, 92], hip: [80, 90], kn: [118, 90], an: [116, 126] },
      b: { head: [76, 36], neck: [76, 48], sh: [76, 54], el: [80, 76], ha: [88, 92], hip: [80, 90], kn: [118, 90], an: [156, 88] }
    },
    leg_curl: {
      view: 'side',
      eq: 'bench_flat',
      glow: 'legs',
      periodMs: 2300,
      phaseLabel: ['เหยียดขาคุมจังหวะ', 'พับขาหลังเข้าสุด'],
      a: { head: [158, 84], neck: [144, 86], sh: [136, 88], el: [146, 104], ha: [152, 118], hip: [100, 90], kn: [64, 92], an: [30, 92] },
      b: { head: [158, 84], neck: [144, 86], sh: [136, 88], el: [146, 104], ha: [152, 118], hip: [100, 90], kn: [64, 92], an: [80, 62] }
    },
    hip_thrust: {
      view: 'side',
      eq: 'hip_bench',
      glow: 'legs',
      periodMs: 2400,
      phaseLabel: ['ลดสะโพกลง', 'ดันสะโพกบีบก้นค้าง'],
      a: { head: [66, 74], neck: [74, 84], sh: [78, 90], el: [92, 104], ha: [108, 112], hip: [106, 120], kn: [140, 98], an: [146, 132] },
      b: { head: [60, 78], neck: [70, 82], sh: [78, 84], el: [94, 86], ha: [112, 86], hip: [114, 86], kn: [146, 92], an: [146, 132] }
    },
    calf_raise: {
      view: 'side',
      eq: 'floor',
      glow: 'legs',
      periodMs: 2000,
      phaseLabel: ['หย่อนส้นเท้ายืดน่อง', 'เขย่งสูงสุดค้าง 1 วิ'],
      a: { head: [110, 28], neck: [110, 40], sh: [110, 46], el: [110, 70], ha: [110, 92], hip: [110, 82], kn: [112, 108], an: [110, 132] },
      b: { head: [110, 18], neck: [110, 30], sh: [110, 36], el: [110, 60], ha: [110, 82], hip: [110, 72], kn: [112, 98], an: [112, 122] }
    },
    ohp_front: {
      view: 'front',
      eq: 'ohp',
      glow: 'shoulders',
      periodMs: 2400,
      phaseLabel: ['ลดลงระดับหู/คาง', 'ดันขึ้นเหนือศีรษะ'],
      a: { head: [110, 36], neck: [110, 48], lSh: [92, 54], lEl: [68, 66], lHa: [72, 42], rSh: [128, 54], rEl: [152, 66], rHa: [148, 42], hip: [110, 90], lKn: [98, 114], lAn: [96, 136], rKn: [122, 114], rAn: [124, 136] },
      b: { head: [110, 36], neck: [110, 48], lSh: [92, 54], lEl: [84, 34], lHa: [88, 12], rSh: [128, 54], rEl: [136, 34], rHa: [132, 12], hip: [110, 90], lKn: [98, 114], lAn: [96, 136], rKn: [122, 114], rAn: [124, 136] }
    },
    lateral_raise: {
      view: 'front',
      eq: 'lateral',
      glow: 'shoulders',
      periodMs: 2300,
      phaseLabel: ['คุมลงข้างลำตัว', 'กางออกระดับไหล่'],
      a: { head: [110, 32], neck: [110, 44], lSh: [92, 50], lEl: [86, 72], lHa: [84, 92], rSh: [128, 50], rEl: [134, 72], rHa: [136, 92], hip: [110, 86], lKn: [98, 112], lAn: [96, 136], rKn: [122, 112], rAn: [124, 136] },
      b: { head: [110, 32], neck: [110, 44], lSh: [92, 50], lEl: [64, 52], lHa: [40, 50], rSh: [128, 50], rEl: [156, 52], rHa: [180, 50], hip: [110, 86], lKn: [98, 112], lAn: [96, 136], rKn: [122, 112], rAn: [124, 136] }
    },
    front_raise: {
      view: 'side',
      eq: 'dumbbell',
      glow: 'shoulders',
      periodMs: 2300,
      phaseLabel: ['คุมลงช้าๆ', 'ยกขึ้นระดับสายตา'],
      a: { head: [100, 26], neck: [100, 38], sh: [100, 44], el: [102, 68], ha: [106, 90], hip: [98, 82], kn: [100, 108], an: [98, 132] },
      b: { head: [100, 26], neck: [100, 38], sh: [100, 44], el: [124, 42], ha: [148, 38], hip: [98, 82], kn: [100, 108], an: [98, 132] }
    },
    bicep_curl: {
      view: 'side',
      eq: 'dumbbell',
      glow: 'arms',
      periodMs: 2200,
      phaseLabel: ['ลดลงช้าๆ ล็อกศอก', 'พับขึ้นบีบหน้าแขน'],
      a: { head: [104, 26], neck: [104, 38], sh: [104, 44], el: [104, 70], ha: [110, 94], hip: [102, 82], kn: [104, 108], an: [102, 132] },
      b: { head: [104, 26], neck: [104, 38], sh: [104, 44], el: [106, 70], ha: [122, 50], hip: [102, 82], kn: [104, 108], an: [102, 132] }
    },
    tricep_pushdown: {
      view: 'side',
      eq: 'cable_high',
      glow: 'arms',
      periodMs: 2100,
      phaseLabel: ['ผ่อนขึ้นศอกนิ่ง', 'กดลงสุดบีบหลังแขน'],
      a: { head: [96, 28], neck: [96, 40], sh: [96, 46], el: [100, 72], ha: [122, 60], hip: [92, 84], kn: [96, 108], an: [94, 132] },
      b: { head: [96, 28], neck: [96, 40], sh: [96, 46], el: [100, 72], ha: [104, 98], hip: [92, 84], kn: [96, 108], an: [94, 132] }
    },
    tricep_overhead: {
      view: 'side',
      eq: 'dumbbell',
      glow: 'arms',
      periodMs: 2300,
      phaseLabel: ['ลดหลังศีรษะยืดสุด', 'เหยียดแขนขึ้นสุด'],
      a: { head: [106, 36], neck: [106, 48], sh: [106, 54], el: [104, 30], ha: [88, 46], hip: [104, 88], kn: [106, 110], an: [104, 132] },
      b: { head: [106, 36], neck: [106, 48], sh: [106, 54], el: [106, 30], ha: [108, 10], hip: [104, 88], kn: [106, 110], an: [104, 132] }
    },
    core_crunch: {
      view: 'side',
      eq: 'floor',
      glow: 'core',
      periodMs: 2200,
      phaseLabel: ['ยืดลำตัวคุมท้อง', 'ม้วนตัวเกร็งหน้าท้อง'],
      a: { head: [120, 50], neck: [112, 62], sh: [110, 68], el: [124, 72], ha: [120, 58], hip: [100, 96], kn: [96, 126], an: [68, 128] },
      b: { head: [134, 84], neck: [124, 84], sh: [120, 88], el: [126, 104], ha: [130, 92], hip: [96, 98], kn: [96, 126], an: [68, 128] }
    },
    leg_raise: {
      view: 'side',
      eq: 'pullup_bar',
      glow: 'core',
      periodMs: 2400,
      phaseLabel: ['คุมขาลงไม่เหวี่ยง', 'ม้วนสะโพกยกขาขึ้น'],
      a: { head: [110, 44], neck: [110, 54], sh: [110, 58], el: [110, 36], ha: [110, 18], hip: [110, 88], kn: [112, 112], an: [112, 134] },
      b: { head: [110, 44], neck: [110, 54], sh: [110, 58], el: [110, 36], ha: [110, 18], hip: [112, 86], kn: [138, 76], an: [162, 74] }
    },
    plank: {
      view: 'side',
      eq: 'floor',
      glow: 'core',
      periodMs: 2800,
      phaseLabel: ['เกร็งท้อง-ก้นนิ่ง', 'หายใจเข้าออกสม่ำเสมอ'],
      a: { head: [166, 92], neck: [152, 96], sh: [144, 98], el: [144, 124], ha: [164, 126], hip: [96, 102], kn: [64, 114], an: [36, 124] },
      b: { head: [166, 90], neck: [152, 94], sh: [144, 96], el: [144, 124], ha: [164, 126], hip: [96, 99], kn: [64, 113], an: [36, 124] }
    },
    cardio_run: {
      view: 'side',
      eq: 'floor',
      glow: 'cardio',
      periodMs: 1100,
      phaseLabel: ['จังหวะก้าวซ้าย', 'จังหวะก้าวขวา'],
      a: { head: [116, 26], neck: [112, 38], sh: [110, 44], el: [124, 62], ha: [138, 54], hip: [104, 78], kn: [126, 98], an: [136, 126], kn2: [86, 102], an2: [68, 122] },
      b: { head: [116, 28], neck: [112, 40], sh: [110, 46], el: [92, 62], ha: [84, 74], hip: [104, 80], kn: [86, 102], an: [68, 122], kn2: [126, 98], an2: [136, 126] }
    }
  };

  function getPresetKey(ex) {
    if (!ex) return 'bench_flat';
    const id = typeof ex === 'string' ? ex : ex.id;
    const muscle = typeof ex === 'object' ? ex.muscle : null;
    return EX_TO_PRESET[id] || MUSCLE_FALLBACK_PRESET[muscle] || 'bench_flat';
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpPose(poseA, poseB, t) {
    const out = {};
    const keys = Object.keys(poseA);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const pa = poseA[k];
      const pb = poseB[k] || pa;
      out[k] = [lerp(pa[0], pb[0], t), lerp(pa[1], pb[1], t)];
    }
    return out;
  }

  function renderEquipmentSVG(eq, p) {
    const s = '#475569';
    const acc = '#38bdf8';
    if (eq === 'bench_flat') {
      return `
        <line x1="20" y1="132" x2="200" y2="132" stroke="#27272a" stroke-width="1.5"/>
        <rect x="48" y="96" width="90" height="7" rx="3" fill="${s}"/>
        <line x1="60" y1="103" x2="56" y2="132" stroke="${s}" stroke-width="4" stroke-linecap="round"/>
        <line x1="126" y1="103" x2="130" y2="132" stroke="${s}" stroke-width="4" stroke-linecap="round"/>
        ${p.ha ? `<circle cx="${p.ha[0].toFixed(1)}" cy="${p.ha[1].toFixed(1)}" r="7" fill="none" stroke="${acc}" stroke-width="3"/>` : ''}
      `;
    }
    if (eq === 'bench_incline') {
      return `
        <line x1="20" y1="132" x2="200" y2="132" stroke="#27272a" stroke-width="1.5"/>
        <line x1="56" y1="68" x2="112" y2="108" stroke="${s}" stroke-width="7" stroke-linecap="round"/>
        <line x1="112" y1="108" x2="142" y2="108" stroke="${s}" stroke-width="7" stroke-linecap="round"/>
        <line x1="76" y1="84" x2="72" y2="132" stroke="${s}" stroke-width="4" stroke-linecap="round"/>
        <line x1="128" y1="108" x2="132" y2="132" stroke="${s}" stroke-width="4" stroke-linecap="round"/>
        ${p.ha ? `<circle cx="${p.ha[0].toFixed(1)}" cy="${p.ha[1].toFixed(1)}" r="6" fill="${acc}" opacity="0.85"/>` : ''}
      `;
    }
    if (eq === 'dips') {
      return `
        <line x1="20" y1="138" x2="200" y2="138" stroke="#27272a" stroke-width="1.5"/>
        <line x1="76" y1="82" x2="120" y2="82" stroke="${s}" stroke-width="4" stroke-linecap="round"/>
        <line x1="82" y1="82" x2="82" y2="138" stroke="${s}" stroke-width="4"/>
        <line x1="114" y1="82" x2="114" y2="138" stroke="${s}" stroke-width="4"/>
      `;
    }
    if (eq === 'pulldown') {
      return `
        <line x1="110" y1="2" x2="110" y2="${((p.lHa[1] + p.rHa[1]) / 2).toFixed(1)}" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 2"/>
        <line x1="${(p.lHa[0] - 10).toFixed(1)}" y1="${p.lHa[1].toFixed(1)}" x2="${(p.rHa[0] + 10).toFixed(1)}" y2="${p.rHa[1].toFixed(1)}" stroke="${acc}" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="84" y="102" width="52" height="6" rx="3" fill="${s}"/>
      `;
    }
    if (eq === 'cable_row') {
      return `
        <line x1="20" y1="132" x2="200" y2="132" stroke="#27272a" stroke-width="1.5"/>
        <rect x="58" y="108" width="66" height="6" rx="3" fill="${s}"/>
        <line x1="186" y1="78" x2="${p.ha[0].toFixed(1)}" y2="${p.ha[1].toFixed(1)}" stroke="${acc}" stroke-width="2" stroke-dasharray="3 2"/>
        <line x1="186" y1="30" x2="186" y2="132" stroke="${s}" stroke-width="5"/>
      `;
    }
    if (eq === 'cable_high') {
      return `
        <line x1="20" y1="134" x2="200" y2="134" stroke="#27272a" stroke-width="1.5"/>
        <line x1="168" y1="12" x2="168" y2="134" stroke="${s}" stroke-width="5"/>
        <line x1="168" y1="18" x2="${p.ha[0].toFixed(1)}" y2="${p.ha[1].toFixed(1)}" stroke="${acc}" stroke-width="2" stroke-dasharray="3 2"/>
        <circle cx="${p.ha[0].toFixed(1)}" cy="${p.ha[1].toFixed(1)}" r="4" fill="${acc}"/>
      `;
    }
    if (eq === 'barbell_low' || eq === 'squat_bar') {
      const bx = eq === 'squat_bar' ? p.sh[0] - 2 : p.ha[0];
      const by = eq === 'squat_bar' ? p.sh[1] - 6 : p.ha[1];
      return `
        <line x1="20" y1="134" x2="200" y2="134" stroke="#27272a" stroke-width="1.5"/>
        <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="9" fill="none" stroke="${acc}" stroke-width="3.2"/>
        <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="2.5" fill="${acc}"/>
      `;
    }
    if (eq === 'dumbbell') {
      return `
        <line x1="20" y1="134" x2="200" y2="134" stroke="#27272a" stroke-width="1.5"/>
        <circle cx="${p.ha[0].toFixed(1)}" cy="${p.ha[1].toFixed(1)}" r="5.5" fill="${acc}" opacity="0.9"/>
      `;
    }
    if (eq === 'chair') {
      return `
        <line x1="20" y1="134" x2="200" y2="134" stroke="#27272a" stroke-width="1.5"/>
        <rect x="66" y="42" width="6" height="54" rx="3" fill="${s}"/>
        <rect x="66" y="94" width="54" height="6" rx="3" fill="${s}"/>
        <circle cx="${p.an[0].toFixed(1)}" cy="${p.an[1].toFixed(1)}" r="5" fill="${acc}"/>
      `;
    }
    if (eq === 'hip_bench') {
      return `
        <line x1="20" y1="134" x2="200" y2="134" stroke="#27272a" stroke-width="1.5"/>
        <rect x="34" y="88" width="46" height="46" rx="4" fill="#1e293b" stroke="${s}" stroke-width="2"/>
        <circle cx="${p.hip[0].toFixed(1)}" cy="${(p.hip[1] - 4).toFixed(1)}" r="8" fill="none" stroke="${acc}" stroke-width="3"/>
      `;
    }
    if (eq === 'ohp') {
      return `
        <line x1="${(p.lHa[0] - 12).toFixed(1)}" y1="${p.lHa[1].toFixed(1)}" x2="${(p.rHa[0] + 12).toFixed(1)}" y2="${p.rHa[1].toFixed(1)}" stroke="${acc}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="${(p.lHa[0] - 10).toFixed(1)}" cy="${p.lHa[1].toFixed(1)}" r="5" fill="${acc}"/>
        <circle cx="${(p.rHa[0] + 10).toFixed(1)}" cy="${p.rHa[1].toFixed(1)}" r="5" fill="${acc}"/>
      `;
    }
    if (eq === 'lateral' || eq === 'fly') {
      return `
        <circle cx="${p.lHa[0].toFixed(1)}" cy="${p.lHa[1].toFixed(1)}" r="5" fill="${acc}"/>
        <circle cx="${p.rHa[0].toFixed(1)}" cy="${p.rHa[1].toFixed(1)}" r="5" fill="${acc}"/>
      `;
    }
    if (eq === 'pullup_bar') {
      return `
        <line x1="60" y1="16" x2="160" y2="16" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>
      `;
    }
    return `<line x1="20" y1="134" x2="200" y2="134" stroke="#27272a" stroke-width="1.5"/>`;
  }

  function renderGlowSpot(preset, p, t) {
    const glowOp = (0.28 + 0.65 * t).toFixed(2);
    const glowR = (7 + 4.5 * t).toFixed(1);
    const spots = [];
    if (preset.view === 'front') {
      if (preset.glow === 'chest') spots.push([110, lerp(p.lSh[1], p.hip[1], 0.25)]);
      else if (preset.glow === 'back') spots.push([95, p.lSh[1] + 14], [125, p.rSh[1] + 14]);
      else if (preset.glow === 'shoulders') spots.push([p.lSh[0], p.lSh[1]], [p.rSh[0], p.rSh[1]]);
    } else {
      if (preset.glow === 'chest') spots.push([lerp(p.sh[0], p.hip[0], 0.22), lerp(p.sh[1], p.hip[1], 0.22)]);
      else if (preset.glow === 'back') spots.push([lerp(p.sh[0], p.hip[0], 0.35), lerp(p.sh[1], p.hip[1], 0.35)]);
      else if (preset.glow === 'legs' || preset.glow === 'cardio') spots.push([lerp(p.hip[0], p.kn[0], 0.5), lerp(p.hip[1], p.kn[1], 0.5)]);
      else if (preset.glow === 'shoulders') spots.push([p.sh[0], p.sh[1]]);
      else if (preset.glow === 'arms') spots.push([lerp(p.sh[0], p.el[0], 0.55), lerp(p.sh[1], p.el[1], 0.55)]);
      else if (preset.glow === 'core') spots.push([lerp(p.sh[0], p.hip[0], 0.65), lerp(p.sh[1], p.hip[1], 0.65)]);
    }
    return spots.map(([gx, gy]) => `
      <circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${(Number(glowR) * 1.5).toFixed(1)}" fill="#a3e635" opacity="${(Number(glowOp) * 0.35).toFixed(2)}"/>
      <circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${glowR}" fill="#a3e635" opacity="${glowOp}"/>
    `).join('');
  }

  function renderFrameSVG(preset, t) {
    const p = lerpPose(preset.a, preset.b, t);
    const eqSvg = renderEquipmentSVG(preset.eq, p);
    const glowSvg = renderGlowSpot(preset, p, t);
    const limb = '#e2e8f0';
    const limbBack = '#64748b';
    const torso = '#cbd5e1';

    let bodySvg = '';
    if (preset.view === 'front') {
      bodySvg = `
        <!-- Torso -->
        <polygon points="${p.lSh[0].toFixed(1)},${p.lSh[1].toFixed(1)} ${p.rSh[0].toFixed(1)},${p.rSh[1].toFixed(1)} ${(p.hip[0] + 11).toFixed(1)},${p.hip[1].toFixed(1)} ${(p.hip[0] - 11).toFixed(1)},${p.hip[1].toFixed(1)}" fill="${torso}" opacity="0.9"/>
        <!-- Head -->
        <circle cx="${p.head[0].toFixed(1)}" cy="${p.head[1].toFixed(1)}" r="9" fill="${limb}"/>
        <!-- Legs -->
        <line x1="${(p.hip[0] - 7).toFixed(1)}" y1="${p.hip[1].toFixed(1)}" x2="${p.lKn[0].toFixed(1)}" y2="${p.lKn[1].toFixed(1)}" stroke="${limb}" stroke-width="8" stroke-linecap="round"/>
        <line x1="${p.lKn[0].toFixed(1)}" y1="${p.lKn[1].toFixed(1)}" x2="${p.lAn[0].toFixed(1)}" y2="${p.lAn[1].toFixed(1)}" stroke="${limb}" stroke-width="6.5" stroke-linecap="round"/>
        <line x1="${(p.hip[0] + 7).toFixed(1)}" y1="${p.hip[1].toFixed(1)}" x2="${p.rKn[0].toFixed(1)}" y2="${p.rKn[1].toFixed(1)}" stroke="${limb}" stroke-width="8" stroke-linecap="round"/>
        <line x1="${p.rKn[0].toFixed(1)}" y1="${p.rKn[1].toFixed(1)}" x2="${p.rAn[0].toFixed(1)}" y2="${p.rAn[1].toFixed(1)}" stroke="${limb}" stroke-width="6.5" stroke-linecap="round"/>
        <!-- Arms -->
        <line x1="${p.lSh[0].toFixed(1)}" y1="${p.lSh[1].toFixed(1)}" x2="${p.lEl[0].toFixed(1)}" y2="${p.lEl[1].toFixed(1)}" stroke="${limb}" stroke-width="7" stroke-linecap="round"/>
        <line x1="${p.lEl[0].toFixed(1)}" y1="${p.lEl[1].toFixed(1)}" x2="${p.lHa[0].toFixed(1)}" y2="${p.lHa[1].toFixed(1)}" stroke="${limb}" stroke-width="5.5" stroke-linecap="round"/>
        <line x1="${p.rSh[0].toFixed(1)}" y1="${p.rSh[1].toFixed(1)}" x2="${p.rEl[0].toFixed(1)}" y2="${p.rEl[1].toFixed(1)}" stroke="${limb}" stroke-width="7" stroke-linecap="round"/>
        <line x1="${p.rEl[0].toFixed(1)}" y1="${p.rEl[1].toFixed(1)}" x2="${p.rHa[0].toFixed(1)}" y2="${p.rHa[1].toFixed(1)}" stroke="${limb}" stroke-width="5.5" stroke-linecap="round"/>
      `;
    } else {
      const backLeg = (p.kn2 && p.an2)
        ? `<line x1="${p.hip[0].toFixed(1)}" y1="${p.hip[1].toFixed(1)}" x2="${p.kn2[0].toFixed(1)}" y2="${p.kn2[1].toFixed(1)}" stroke="${limbBack}" stroke-width="8" stroke-linecap="round"/>
           <line x1="${p.kn2[0].toFixed(1)}" y1="${p.kn2[1].toFixed(1)}" x2="${p.an2[0].toFixed(1)}" y2="${p.an2[1].toFixed(1)}" stroke="${limbBack}" stroke-width="6.5" stroke-linecap="round"/>`
        : '';
      bodySvg = `
        ${backLeg}
        <!-- Torso -->
        <line x1="${p.sh[0].toFixed(1)}" y1="${p.sh[1].toFixed(1)}" x2="${p.hip[0].toFixed(1)}" y2="${p.hip[1].toFixed(1)}" stroke="${torso}" stroke-width="13" stroke-linecap="round"/>
        <!-- Neck & Head -->
        <line x1="${p.sh[0].toFixed(1)}" y1="${p.sh[1].toFixed(1)}" x2="${p.neck[0].toFixed(1)}" y2="${p.neck[1].toFixed(1)}" stroke="${torso}" stroke-width="6" stroke-linecap="round"/>
        <circle cx="${p.head[0].toFixed(1)}" cy="${p.head[1].toFixed(1)}" r="8.5" fill="${limb}"/>
        <!-- Front Leg -->
        <line x1="${p.hip[0].toFixed(1)}" y1="${p.hip[1].toFixed(1)}" x2="${p.kn[0].toFixed(1)}" y2="${p.kn[1].toFixed(1)}" stroke="${limb}" stroke-width="9" stroke-linecap="round"/>
        <line x1="${p.kn[0].toFixed(1)}" y1="${p.kn[1].toFixed(1)}" x2="${p.an[0].toFixed(1)}" y2="${p.an[1].toFixed(1)}" stroke="${limb}" stroke-width="7" stroke-linecap="round"/>
        <!-- Arm -->
        <line x1="${p.sh[0].toFixed(1)}" y1="${p.sh[1].toFixed(1)}" x2="${p.el[0].toFixed(1)}" y2="${p.el[1].toFixed(1)}" stroke="${limb}" stroke-width="7" stroke-linecap="round"/>
        <line x1="${p.el[0].toFixed(1)}" y1="${p.el[1].toFixed(1)}" x2="${p.ha[0].toFixed(1)}" y2="${p.ha[1].toFixed(1)}" stroke="${limb}" stroke-width="5.5" stroke-linecap="round"/>
      `;
    }

    return `${eqSvg}${bodySvg}${glowSvg}`;
  }

  let rafId = null;
  let globalSpeed = 1;
  let pausedMap = {};

  function tick(now) {
    const nodes = document.querySelectorAll('svg[data-ex-anim]');
    if (!nodes.length) {
      rafId = null;
      return;
    }
    nodes.forEach((svg) => {
      const uid = svg.dataset.animUid || '';
      if (pausedMap[uid]) return;
      const key = svg.dataset.exAnim;
      const preset = PRESETS[key] || PRESETS.bench_flat;
      const period = (preset.periodMs || 2400) / globalSpeed;
      const phase = ((now % period) / period);
      const t = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      svg.innerHTML = renderFrameSVG(preset, t);

      const labelEl = svg.parentElement?.querySelector('[data-anim-phase]');
      if (labelEl && preset.phaseLabel) {
        labelEl.textContent = phase < 0.5 ? preset.phaseLabel[0] : preset.phaseLabel[1];
      }
    });
    rafId = root.requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (!rafId && typeof root.requestAnimationFrame === 'function') {
      rafId = root.requestAnimationFrame(tick);
    }
  }

  function togglePause(uid) {
    pausedMap[uid] = !pausedMap[uid];
    const btn = document.querySelector(`[data-anim-toggle="${uid}"]`);
    if (btn) {
      btn.innerHTML = pausedMap[uid]
        ? '<i class="ph-bold ph-play"></i>'
        : '<i class="ph-bold ph-pause"></i>';
    }
    if (!pausedMap[uid]) ensureRunning();
  }

  // รายการท่าที่เรนเดอร์ไฟล์ 3D Anatomical MP4 (Blender + Z-Anatomy) ไว้ใน /demos/<id>.mp4 แล้ว
  const READY_3D_VIDEOS = {
    bicep_curl_db: '/demos/bicep_curl_db.mp4'
  };

  function toggleVideoPause(uid) {
    const vid = document.querySelector(`video[data-vid-uid="${uid}"]`);
    const btn = document.querySelector(`[data-anim-toggle="${uid}"]`);
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      if (btn) btn.innerHTML = '<i class="ph-bold ph-pause"></i>';
    } else {
      vid.pause();
      if (btn) btn.innerHTML = '<i class="ph-bold ph-play"></i>';
    }
  }

  function toggleSpeed(btn) {
    globalSpeed = globalSpeed === 1 ? 0.5 : 1;
    document.querySelectorAll('[data-anim-speed]').forEach((b) => {
      b.textContent = globalSpeed === 1 ? '1×' : '0.5×';
    });
    document.querySelectorAll('video[data-vid-uid]').forEach((v) => {
      v.playbackRate = globalSpeed;
    });
  }

  function renderAnimatedDemo(ex) {
    const id = typeof ex === 'string' ? ex : (ex && ex.id);
    const videoUrl = id && READY_3D_VIDEOS[id];
    if (videoUrl) {
      const uid = `v3d_${id}`;
      return `
        <div class="rounded-xl bg-[#0e1015] border border-zinc-800/90 p-2.5 space-y-2">
          <div class="flex items-center justify-between gap-2 text-[10px]">
            <span class="flex items-center gap-1.5 text-brand-400 font-semibold">
              <span class="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              3D Anatomy (Live)
            </span>
            <div class="flex items-center gap-1.5">
              <span class="text-slate-400">กล้ามเนื้อสีแดง = มัดหลัก</span>
              <button type="button" data-anim-speed onclick="PanHoonAnimator.toggleSpeed(this)" class="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-slate-300 font-mono text-[11px]">${globalSpeed === 1 ? '1×' : '0.5×'}</button>
              <button type="button" data-anim-toggle="${uid}" onclick="PanHoonAnimator.toggleVideoPause('${uid}')" aria-label="เล่น/หยุดวิดีโอ" class="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 text-slate-300 flex items-center justify-center">
                <i class="ph-bold ph-pause"></i>
              </button>
            </div>
          </div>
          <video data-vid-uid="${uid}" src="${videoUrl}" autoplay loop muted playsinline class="w-full max-h-56 object-contain rounded-lg bg-[#0e1015] mx-auto"></video>
        </div>
      `;
    }

    const key = getPresetKey(ex);
    const preset = PRESETS[key] || PRESETS.bench_flat;
    const uid = `${key}_${(ex && ex.id) || 'ex'}`;
    const initialSvg = renderFrameSVG(preset, 0.2);

    // Kick off loop on next frame once inserted into DOM
    if (typeof root.requestAnimationFrame === 'function') {
      root.requestAnimationFrame(ensureRunning);
    }

    return `
      <div class="rounded-xl bg-[#0b0d12] border border-zinc-800/90 p-2.5 space-y-2">
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <span class="flex items-center gap-1.5 text-brand-400 font-semibold">
            <span class="inline-block w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse"></span>
            โมเดลสาธิตท่า (Live)
          </span>
          <div class="flex items-center gap-1.5">
            <span data-anim-phase class="text-slate-400">${preset.phaseLabel ? preset.phaseLabel[0] : ''}</span>
            <button type="button" data-anim-speed onclick="PanHoonAnimator.toggleSpeed(this)" class="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-slate-300 font-mono text-[11px]">${globalSpeed === 1 ? '1×' : '0.5×'}</button>
            <button type="button" data-anim-toggle="${uid}" onclick="PanHoonAnimator.togglePause('${uid}')" aria-label="เล่น/หยุดอนิเมชัน" class="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 text-slate-300 flex items-center justify-center">
              <i class="ph-bold ph-pause"></i>
            </button>
          </div>
        </div>
        <svg viewBox="0 0 220 144" class="w-full h-36 block" data-ex-anim="${key}" data-anim-uid="${uid}" role="img" aria-label="อนิเมชันสาธิตท่า ${(ex && ex.name) || ''}">
          ${initialSvg}
        </svg>
      </div>
    `;
  }

  const api = {
    PRESETS,
    EX_TO_PRESET,
    READY_3D_VIDEOS,
    getPresetKey,
    renderAnimatedDemo,
    ensureRunning,
    togglePause,
    toggleVideoPause,
    toggleSpeed
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonAnimator = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
