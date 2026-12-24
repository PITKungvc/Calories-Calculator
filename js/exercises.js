// PanHoon (ปั้นหุ่น) — คลังท่าออกกำลังกายมาตรฐานและตารางเวทเริ่มต้น (Hevy-Lite)
(function (root) {
  'use strict';

  const MUSCLE_GROUPS = [
    { id: 'all', label: 'ทั้งหมด' },
    { id: 'chest', label: 'อก' },
    { id: 'back', label: 'หลัง' },
    { id: 'legs', label: 'ขา' },
    { id: 'shoulders', label: 'ไหล่' },
    { id: 'arms', label: 'แขน' },
    { id: 'core', label: 'ท้อง' },
    { id: 'cardio', label: 'คาร์ดิโอ' }
  ];

  const EXERCISES = [
    // อก (Chest)
    { id: 'bench_press_bb', name: 'Bench Press (Barbell)', th: 'อกกลาง บาร์เบล', muscle: 'chest', eq: 'Barbell' },
    { id: 'incline_bench_db', name: 'Incline Dumbbell Press', th: 'อกบน ดัมเบล', muscle: 'chest', eq: 'Dumbbell' },
    { id: 'flat_press_db', name: 'Dumbbell Bench Press', th: 'อกกลาง ดัมเบล', muscle: 'chest', eq: 'Dumbbell' },
    { id: 'incline_bench_bb', name: 'Incline Bench Press (Barbell)', th: 'อกบน บาร์เบล', muscle: 'chest', eq: 'Barbell' },
    { id: 'chest_press_machine', name: 'Chest Press (Machine)', th: 'อกกลาง เครื่อง', muscle: 'chest', eq: 'Machine' },
    { id: 'pec_deck', name: 'Pec Deck / Butterfly', th: 'หนีบอก เครื่อง', muscle: 'chest', eq: 'Machine' },
    { id: 'cable_fly', name: 'Cable Fly', th: 'เคเบิล ฟลาย', muscle: 'chest', eq: 'Cable' },
    { id: 'dips_chest', name: 'Chest Dips', th: 'ดิปส์ อกล่าง', muscle: 'chest', eq: 'Bodyweight' },
    { id: 'push_up', name: 'Push Up', th: 'วิดพื้น', muscle: 'chest', eq: 'Bodyweight' },

    // หลัง (Back)
    { id: 'lat_pulldown', name: 'Lat Pulldown (Cable)', th: 'ดึงปีกบน เคเบิล', muscle: 'back', eq: 'Cable' },
    { id: 'pull_up', name: 'Pull Up', th: 'ดึงข้อ', muscle: 'back', eq: 'Bodyweight' },
    { id: 'seated_cable_row', name: 'Seated Cable Row', th: 'ดึงหลังกลาง เคเบิล', muscle: 'back', eq: 'Cable' },
    { id: 'barbell_row', name: 'Bent Over Row (Barbell)', th: 'บาร์เบล โรว์', muscle: 'back', eq: 'Barbell' },
    { id: 'dumbbell_row', name: 'One-Arm Dumbbell Row', th: 'ดัมเบล โรว์ ข้างเดียว', muscle: 'back', eq: 'Dumbbell' },
    { id: 'tbar_row', name: 'T-Bar Row', th: 'ทีบาร์ โรว์', muscle: 'back', eq: 'Machine' },
    { id: 'deadlift_bb', name: 'Deadlift (Barbell)', th: 'เดดลิฟต์', muscle: 'back', eq: 'Barbell' },
    { id: 'straight_arm_pulldown', name: 'Straight Arm Lat Pulldown', th: 'กดแขนตรง ปีกหลัง', muscle: 'back', eq: 'Cable' },
    { id: 'face_pull', name: 'Face Pull (Cable)', th: 'เฟซพูล ไหล่หลัง', muscle: 'back', eq: 'Cable' },

    // ขา (Legs)
    { id: 'squat_bb', name: 'Squat (Barbell)', th: 'สควอท บาร์เบล', muscle: 'legs', eq: 'Barbell' },
    { id: 'leg_press', name: 'Leg Press', th: 'ถีบขา เครื่อง', muscle: 'legs', eq: 'Machine' },
    { id: 'hack_squat', name: 'Hack Squat', th: 'แฮ็ค สควอท', muscle: 'legs', eq: 'Machine' },
    { id: 'rdl_bb', name: 'Romanian Deadlift (RDL)', th: 'อาร์ดีแอล ขาหลัง/ก้น', muscle: 'legs', eq: 'Barbell' },
    { id: 'rdl_db', name: 'Romanian Deadlift (Dumbbell)', th: 'อาร์ดีแอล ดัมเบล', muscle: 'legs', eq: 'Dumbbell' },
    { id: 'leg_extension', name: 'Leg Extension', th: 'เตะหน้าขา', muscle: 'legs', eq: 'Machine' },
    { id: 'leg_curl', name: 'Seated / Lying Leg Curl', th: 'พับขาหลัง', muscle: 'legs', eq: 'Machine' },
    { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', th: 'บัลแกเรียน สควอท', muscle: 'legs', eq: 'Dumbbell' },
    { id: 'lunges_db', name: 'Walking Lunges', th: 'ลันจ์', muscle: 'legs', eq: 'Dumbbell' },
    { id: 'hip_thrust', name: 'Hip Thrust (Barbell)', th: 'ดันสะโพก ก้น', muscle: 'legs', eq: 'Barbell' },
    { id: 'calf_raise', name: 'Standing Calf Raise', th: 'เขย่งน่อง', muscle: 'legs', eq: 'Machine' },

    // ไหล่ (Shoulders)
    { id: 'ohp_db', name: 'Shoulder Press (Dumbbell)', th: 'ดันไหล่ ดัมเบล', muscle: 'shoulders', eq: 'Dumbbell' },
    { id: 'ohp_bb', name: 'Overhead Press (Barbell)', th: 'ดันไหล่ บาร์เบล', muscle: 'shoulders', eq: 'Barbell' },
    { id: 'shoulder_press_machine', name: 'Shoulder Press (Machine)', th: 'ดันไหล่ เครื่อง', muscle: 'shoulders', eq: 'Machine' },
    { id: 'lateral_raise_db', name: 'Lateral Raise (Dumbbell)', th: 'กางไหล่ข้าง ดัมเบล', muscle: 'shoulders', eq: 'Dumbbell' },
    { id: 'lateral_raise_cable', name: 'Lateral Raise (Cable)', th: 'กางไหล่ข้าง เคเบิล', muscle: 'shoulders', eq: 'Cable' },
    { id: 'rear_delt_fly', name: 'Reverse Pec Deck (Rear Delt)', th: 'ไหล่หลัง เครื่อง', muscle: 'shoulders', eq: 'Machine' },
    { id: 'front_raise', name: 'Front Raise (Dumbbell)', th: 'ยกไหล่หน้า', muscle: 'shoulders', eq: 'Dumbbell' },

    // แขน (Arms)
    { id: 'bicep_curl_db', name: 'Bicep Curl (Dumbbell)', th: 'หน้าแขน ดัมเบล', muscle: 'arms', eq: 'Dumbbell' },
    { id: 'bicep_curl_bb', name: 'Barbell / EZ-Bar Curl', th: 'หน้าแขน บาร์เบล', muscle: 'arms', eq: 'Barbell' },
    { id: 'hammer_curl', name: 'Hammer Curl (Dumbbell)', th: 'แฮมเมอร์ เคิร์ล', muscle: 'arms', eq: 'Dumbbell' },
    { id: 'incline_curl', name: 'Incline Dumbbell Curl', th: 'หน้าแขน เบนช์เอียง', muscle: 'arms', eq: 'Dumbbell' },
    { id: 'preacher_curl', name: 'Preacher Curl', th: 'พรีเชอร์ เคิร์ล', muscle: 'arms', eq: 'Machine' },
    { id: 'tricep_pushdown', name: 'Tricep Rope Pushdown', th: 'หลังแขน เคเบิลเชือก', muscle: 'arms', eq: 'Cable' },
    { id: 'overhead_tricep_ext', name: 'Overhead Tricep Extension', th: 'หลังแขน เหนือศีรษะ', muscle: 'arms', eq: 'Cable' },
    { id: 'skull_crusher', name: 'Skull Crusher (EZ-Bar)', th: 'หลังแขน นอนยกบาร์', muscle: 'arms', eq: 'Barbell' },

    // ท้อง (Core)
    { id: 'cable_crunch', name: 'Cable Crunch', th: 'ท้องบน เคเบิล', muscle: 'core', eq: 'Cable' },
    { id: 'hanging_leg_raise', name: 'Hanging Leg Raise', th: 'ยกขาโหนบาร์ ท้องล่าง', muscle: 'core', eq: 'Bodyweight' },
    { id: 'plank', name: 'Plank (วินาที)', th: 'แพลงก์', muscle: 'core', eq: 'Bodyweight' },
    { id: 'ab_wheel', name: 'Ab Wheel Rollout', th: 'ลูกกลิ้งหน้าท้อง', muscle: 'core', eq: 'Bodyweight' },

    // คาร์ดิโอ (Cardio)
    { id: 'incline_walk', name: 'Incline Treadmill Walk', th: 'เดินชัน ลู่วิ่ง (นาที)', muscle: 'cardio', eq: 'Machine' },
    { id: 'running', name: 'Running / Jogging', th: 'วิ่ง (นาที)', muscle: 'cardio', eq: 'Bodyweight' },
    { id: 'cycling', name: 'Stationary Bike', th: 'ปั่นจักรยาน (นาที)', muscle: 'cardio', eq: 'Machine' }
  ];

  const DEFAULT_ROUTINES = [
    {
      id: 'rt_push',
      name: 'Push Day (อก + ไหล่ + หลังแขน)',
      exercises: [
        { id: 'incline_bench_db', name: 'Incline Dumbbell Press', muscle: 'chest', defaultSets: 3 },
        { id: 'chest_press_machine', name: 'Chest Press (Machine)', muscle: 'chest', defaultSets: 3 },
        { id: 'lateral_raise_db', name: 'Lateral Raise (Dumbbell)', muscle: 'shoulders', defaultSets: 4 },
        { id: 'tricep_pushdown', name: 'Tricep Rope Pushdown', muscle: 'arms', defaultSets: 3 }
      ]
    },
    {
      id: 'rt_pull',
      name: 'Pull Day (หลัง + ไหล่หลัง + หน้าแขน)',
      exercises: [
        { id: 'lat_pulldown', name: 'Lat Pulldown (Cable)', muscle: 'back', defaultSets: 3 },
        { id: 'seated_cable_row', name: 'Seated Cable Row', muscle: 'back', defaultSets: 3 },
        { id: 'face_pull', name: 'Face Pull (Cable)', muscle: 'back', defaultSets: 3 },
        { id: 'hammer_curl', name: 'Hammer Curl (Dumbbell)', muscle: 'arms', defaultSets: 3 }
      ]
    },
    {
      id: 'rt_legs',
      name: 'Leg Day (ขา + ก้น + ท้อง)',
      exercises: [
        { id: 'squat_bb', name: 'Squat (Barbell)', muscle: 'legs', defaultSets: 3 },
        { id: 'rdl_db', name: 'Romanian Deadlift (Dumbbell)', muscle: 'legs', defaultSets: 3 },
        { id: 'leg_extension', name: 'Leg Extension', muscle: 'legs', defaultSets: 3 },
        { id: 'leg_curl', name: 'Seated / Lying Leg Curl', muscle: 'legs', defaultSets: 3 },
        { id: 'calf_raise', name: 'Standing Calf Raise', muscle: 'legs', defaultSets: 3 }
      ]
    }
  ];

  const api = { MUSCLE_GROUPS, EXERCISES, DEFAULT_ROUTINES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonExercises = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
