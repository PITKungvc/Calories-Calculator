// PanHoon (ปั้นหุ่น) — คลังท่าออกกำลังกายมาตรฐาน, วิธีเล่นที่ถูกต้อง (Form Cues) และโมเดลกล้ามเนื้อ SVG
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

  const DEFAULT_CUES = {
    chest: 'บีบสะบักลง-เข้าหากัน แอ่นอกเล็กน้อย คุมจังหวะลงช้าๆ แล้วดันขึ้นโฟกัสกล้ามเนื้ออก',
    back: 'ดึงด้วยข้อศอก ไม่ใช้แขนดึงอย่างเดียว บีบสะบักค้าง 1 วิตรงจุดสูงสุด คุมลงช้าๆ',
    legs: 'เกร็งแกนกลางลำตัว หลังตรง เข่าชี้ตามแนวปลายเท้า คุมจังหวะลงลึกพอดีแล้วดันจากส้นเท้า',
    shoulders: 'กดไหล่ลงไม่ยักไหล่ คุมแกนกลางไม่แอ่นหลัง ดัน/กางขึ้นแบบไม่เหวี่ยงตัว',
    arms: 'ล็อกข้อศอกให้อยู่กับที่ ไม่เหวี่ยงหลัง โฟกัสบีบกล้ามเนื้อแขนช่วงสุดจังหวะ',
    core: 'ม้วนเชิงกรานและเกร็งหน้าท้องตลอดเซต หายใจออกตอนหดตัว ไม่ดึงคอ',
    cardio: 'คุมจังหวะหายใจสม่ำเสมอ รักษา Heart Rate โซน 2–3 ต่อเนื่อง'
  };

  const EXERCISES = [
    // อก (Chest)
    { id: 'bench_press_bb', name: 'Bench Press (Barbell)', th: 'อกกลาง บาร์เบล', muscle: 'chest', eq: 'Barbell', cue: 'วางเท้าแน่น บีบสะบักลงเบาะ ลดบาร์แตะกลางอก (ศอกทำมุม ~45°) แล้วดันขึ้น' },
    { id: 'incline_bench_db', name: 'Incline Dumbbell Press', th: 'อกบน ดัมเบล', muscle: 'chest', eq: 'Dumbbell', cue: 'ปรับเบาะเอียง 30° ลดดัมเบลลงข้างอกบนแบบคุมจังหวะ แล้วดันเฉียงเข้าหากันเล็กน้อย' },
    { id: 'flat_press_db', name: 'Dumbbell Bench Press', th: 'อกกลาง ดัมเบล', muscle: 'chest', eq: 'Dumbbell', cue: 'ศอกกาง ~45° ไม่กาง 90° ลดลงจนรู้สึกยืดหน้าอกเต็มที่แล้วดันขึ้น' },
    { id: 'incline_bench_bb', name: 'Incline Bench Press (Barbell)', th: 'อกบน บาร์เบล', muscle: 'chest', eq: 'Barbell', cue: 'ปรับเบาะ 30° ลดบาร์ลงบริเวณไหปลาร้า/อกบน คุมศอกไม่บานออก' },
    { id: 'chest_press_machine', name: 'Chest Press (Machine)', th: 'อกกลาง เครื่อง', muscle: 'chest', eq: 'Machine', cue: 'ปรับเบาะให้มือจับอยู่ระดับกลางอก กดสะบักติดพนักพิงแล้วดันออก' },
    { id: 'pec_deck', name: 'Pec Deck / Butterfly', th: 'หนีบอก เครื่อง', muscle: 'chest', eq: 'Machine', cue: 'งอศอกเล็กน้อยคงที่ หนีบแขนเข้าหากันโดยโฟกัสบีบหน้าอกด้านในค้าง 1 วิ' },
    { id: 'cable_fly', name: 'Cable Fly', th: 'เคเบิล ฟลาย', muscle: 'chest', eq: 'Cable', cue: 'ก้าวเท้าหนึ่งข้างนำ โน้มตัวเล็กน้อย วาดแขนโค้งเหมือนโอบต้นไม้แล้วบีบอก' },
    { id: 'dips_chest', name: 'Chest Dips', th: 'ดิปส์ อกล่าง', muscle: 'chest', eq: 'Bodyweight', cue: 'โน้มตัวไปข้างหน้า ~20° กางศอกออกเล็กน้อย ลดตัวลงจนไหล่ต่ำกว่าศอกนิดเดียว' },
    { id: 'push_up', name: 'Push Up', th: 'วิดพื้น', muscle: 'chest', eq: 'Bodyweight', cue: 'ลำตัวตรงเป็นเส้นเดียว เกร็งก้นและท้อง ศอกทำมุม 45° จากลำตัว' },

    // หลัง (Back)
    { id: 'lat_pulldown', name: 'Lat Pulldown (Cable)', th: 'ดึงปีกบน เคเบิล', muscle: 'back', eq: 'Cable', cue: 'จับกว้างกว่าไหล่เล็กน้อย กดไหล่ลงก่อนแล้วดึงบาร์ลงหาอกบนด้วยข้อศอก' },
    { id: 'pull_up', name: 'Pull Up', th: 'ดึงข้อ', muscle: 'back', eq: 'Bodyweight', cue: 'เริ่มจากบีบสะบักลง ดึงอกเข้าหาบาร์ คุมจังหวะลงให้สุดแขนไม่กระชาก' },
    { id: 'seated_cable_row', name: 'Seated Cable Row', th: 'ดึงหลังกลาง เคเบิล', muscle: 'back', eq: 'Cable', cue: 'หลังตรงไม่โยกตัว ดึงมือจับเข้าหาสะดือพร้อมบีบสะบักเข้าหากัน' },
    { id: 'barbell_row', name: 'Bent Over Row (Barbell)', th: 'บาร์เบล โรว์', muscle: 'back', eq: 'Barbell', cue: 'พับสะโพก ~45° หลังตรง ดึงบาร์เข้าหาหน้าท้องส่วนล่าง โฟกัสหลังกลาง' },
    { id: 'dumbbell_row', name: 'One-Arm Dumbbell Row', th: 'ดัมเบล โรว์ ข้างเดียว', muscle: 'back', eq: 'Dumbbell', cue: 'วางมือและเข่ายันเบาะ ดึงดัมเบลเฉียงไปทางสะโพก (ไม่ใช่ดึงขึ้นตรงๆ หาไหล่)' },
    { id: 'tbar_row', name: 'T-Bar Row', th: 'ทีบาร์ โรว์', muscle: 'back', eq: 'Machine', cue: 'อกชิดเบาะ (ถ้ามี) ดึงศอกไปด้านหลังให้สุดพร้อมบีบสะบักค้าง 1 วิ' },
    { id: 'deadlift_bb', name: 'Deadlift (Barbell)', th: 'เดดลิฟต์', muscle: 'back', eq: 'Barbell', cue: 'บาร์ชิดหน้าแข้ง หลังตรงเกร็งแกนกลาง ดันพื้นด้วยขาแล้วล็อกสะโพกตอนยืนตรง' },
    { id: 'straight_arm_pulldown', name: 'Straight Arm Lat Pulldown', th: 'กดแขนตรง ปีกหลัง', muscle: 'back', eq: 'Cable', cue: 'โน้มตัวเล็กน้อย แขนเกือบตรง กดบาร์ลงหาหน้าขาโดยใช้ปีกหลัง ไม่ใช้หลังแขน' },
    { id: 'face_pull', name: 'Face Pull (Cable)', th: 'เฟซพูล ไหล่หลัง', muscle: 'back', eq: 'Cable', cue: 'ดึงเชือกเข้าหาหน้าผาก แยกมือออกจากกันพร้อมหมุนไหล่ออก (External Rotation)' },

    // ขา (Legs)
    { id: 'squat_bb', name: 'Squat (Barbell)', th: 'สควอท บาร์เบล', muscle: 'legs', eq: 'Barbell', cue: 'หายใจเข้าเกร็งท้อง ดันสะโพกไปหลังแล้วย่อจนต้นขาขนานพื้น เข่าไม่หุบเข้าใน' },
    { id: 'leg_press', name: 'Leg Press', th: 'ถีบขา เครื่อง', muscle: 'legs', eq: 'Machine', cue: 'หลังล่างและก้นติดเบาะตลอด ห้ามล็อกเข่าตึงสุดตอนดันขึ้น' },
    { id: 'hack_squat', name: 'Hack Squat', th: 'แฮ็ค สควอท', muscle: 'legs', eq: 'Machine', cue: 'หลังชิดเบาะ วางเท้าต่ำลงเล็กน้อยเพื่อเน้นหน้าขา ย่อลงลึกแบบคุมจังหวะ' },
    { id: 'rdl_bb', name: 'Romanian Deadlift (RDL)', th: 'อาร์ดีแอล ขาหลัง/ก้น', muscle: 'legs', eq: 'Barbell', cue: 'งอเข่าเล็กน้อยคงที่ ดันก้นไปด้านหลัง บาร์รูดชิดหน้าขาจนรู้สึกตึงขาหลังแล้วดันสะโพกกลับ' },
    { id: 'rdl_db', name: 'Romanian Deadlift (Dumbbell)', th: 'อาร์ดีแอล ดัมเบล', muscle: 'legs', eq: 'Dumbbell', cue: 'หลังตรง ดันสะโพกไปหลัง ลดดัมเบลชิดหน้าขาถึงแค่ใต้เข่าแล้วบีบก้นดันขึ้น' },
    { id: 'leg_extension', name: 'Leg Extension', th: 'เตะหน้าขา', muscle: 'legs', eq: 'Machine', cue: 'จัดแกนหมุนเครื่องตรงข้อเข่า เตะขึ้นสุดแล้วบีบหน้าขาค้าง 1 วิ คุมลงช้าๆ' },
    { id: 'leg_curl', name: 'Seated / Lying Leg Curl', th: 'พับขาหลัง', muscle: 'legs', eq: 'Machine', cue: 'ล็อกสะโพกติดเบาะไม่ยกก้น พับขาเข้าให้สุดแล้วค่อยๆ ปล่อยกลับช้าๆ' },
    { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', th: 'บัลแกเรียน สควอท', muscle: 'legs', eq: 'Dumbbell', cue: 'โน้มตัวหน้าเล็กน้อย ทิ้งน้ำหนักที่ส้นเท้าหน้า ย่อลงตรงๆ แล้วดันขึ้นจากก้นและหน้าขา' },
    { id: 'lunges_db', name: 'Walking Lunges', th: 'ลันจ์', muscle: 'legs', eq: 'Dumbbell', cue: 'ก้าวพอดีไม่แคบเกินไป ย่อเข่าหลังเกือบแตะพื้น ลำตัวตั้งตรง' },
    { id: 'hip_thrust', name: 'Hip Thrust (Barbell)', th: 'ดันสะโพก ก้น', muscle: 'legs', eq: 'Barbell', cue: 'ขอบเบาะอยู่ใต้สะบัก เก็บคางมองตรง ดันสะโพกขึ้นจนหน้าแข้งตั้งฉากพื้นแล้วบีบก้นค้าง' },
    { id: 'calf_raise', name: 'Standing Calf Raise', th: 'เขย่งน่อง', muscle: 'legs', eq: 'Machine', cue: 'หย่อนส้นเท้าลงยืดน่องสุด 1 วิ แล้วเขย่งขึ้นสูงสุดค้าง 1 วิ ไม่เด้งเร็ว' },

    // ไหล่ (Shoulders)
    { id: 'ohp_db', name: 'Shoulder Press (Dumbbell)', th: 'ดันไหล่ ดัมเบล', muscle: 'shoulders', eq: 'Dumbbell', cue: 'เบาะตั้ง ~80° ศอกเฉียงมาข้างหน้าเล็กน้อย ดันขึ้นตรงๆ ไม่แอ่นหลังล่าง' },
    { id: 'ohp_bb', name: 'Overhead Press (Barbell)', th: 'ดันไหล่ บาร์เบล', muscle: 'shoulders', eq: 'Barbell', cue: 'เกร็งก้นและท้อง ดันบาร์ผ่านหน้าขึ้นเหนือศีรษะในแนวเส้นตรง' },
    { id: 'shoulder_press_machine', name: 'Shoulder Press (Machine)', th: 'ดันไหล่ เครื่อง', muscle: 'shoulders', eq: 'Machine', cue: 'ปรับเบาะให้มือจับอยู่ระดับหู ดันขึ้นไม่ล็อกศอกสุด' },
    { id: 'lateral_raise_db', name: 'Lateral Raise (Dumbbell)', th: 'กางไหล่ข้าง ดัมเบล', muscle: 'shoulders', eq: 'Dumbbell', cue: 'โน้มตัวหน้า 10° กางแขนเฉียงไปด้านหน้าเล็กน้อย (Scapular Plane) สูงแค่ระดับไหล่ ไม่ยักบ่า' },
    { id: 'lateral_raise_cable', name: 'Lateral Raise (Cable)', th: 'กางไหล่ข้าง เคเบิล', muscle: 'shoulders', eq: 'Cable', cue: 'ตั้งรอกระดับข้อมือ กางแขนออกข้างลำตัวแบบตึงต่อเนื่อง โฟกัสไหล่ข้าง' },
    { id: 'rear_delt_fly', name: 'Reverse Pec Deck (Rear Delt)', th: 'ไหล่หลัง เครื่อง', muscle: 'shoulders', eq: 'Machine', cue: 'อกชิดเบาะ กางแขนไปด้านหลังโดยไม่บีบสะบักแรงเกินไป เพื่อเน้นไหล่หลังล้วนๆ' },
    { id: 'front_raise', name: 'Front Raise (Dumbbell)', th: 'ยกไหล่หน้า', muscle: 'shoulders', eq: 'Dumbbell', cue: 'ยกดัมเบลขึ้นด้านหน้าถึงระดับสายตา คุมลงช้าไม่เหวี่ยงตัว' },

    // แขน (Arms)
    { id: 'bicep_curl_db', name: 'Bicep Curl (Dumbbell)', th: 'หน้าแขน ดัมเบล', muscle: 'arms', eq: 'Dumbbell', cue: 'ล็อกศอกแนบลำตัว หงายข้อมือขึ้นตอนพับแขน คุมจังหวะลงช้า 2–3 วิ' },
    { id: 'bicep_curl_bb', name: 'Barbell / EZ-Bar Curl', th: 'หน้าแขน บาร์เบล', muscle: 'arms', eq: 'Barbell', cue: 'ยืนนิ่งไม่โยกหลัง พับบาร์ขึ้นหาอกแล้วบีบหน้าแขน' },
    { id: 'hammer_curl', name: 'Hammer Curl (Dumbbell)', th: 'แฮมเมอร์ เคิร์ล', muscle: 'arms', eq: 'Dumbbell', cue: 'จับดัมเบลแนวตั้ง (นิ้วโป้งชี้ขึ้น) ล็อกศอกนิ่ง เน้นกล้ามเนื้อข้างแขนและท่อนแขน' },
    { id: 'incline_curl', name: 'Incline Dumbbell Curl', th: 'หน้าแขน เบนช์เอียง', muscle: 'arms', eq: 'Dumbbell', cue: 'ปรับเบาะ 45° ปล่อยแขนห้อยหลังลำตัวเพื่อยืดหัวหน้าแขนให้สุดแล้วพับขึ้น' },
    { id: 'preacher_curl', name: 'Preacher Curl', th: 'พรีเชอร์ เคิร์ล', muscle: 'arms', eq: 'Machine', cue: 'วางต้นแขนแนบเบาะ ลดลงเกือบสุด (ไม่กระตุกศอก) แล้วพับขึ้น' },
    { id: 'tricep_pushdown', name: 'Tricep Rope Pushdown', th: 'หลังแขน เคเบิลเชือก', muscle: 'arms', eq: 'Cable', cue: 'ล็อกศอกแนบข้างลำตัว กดเชือกลงสุดแล้วแหวกปลายเชือกออกข้างเล็กน้อย' },
    { id: 'overhead_tricep_ext', name: 'Overhead Tricep Extension', th: 'หลังแขน เหนือศีรษะ', muscle: 'arms', eq: 'Cable', cue: 'ศอกชี้ขึ้น/เฉียงหน้าคงที่ เหยียดแขนออกให้สุด โฟกัสยืดหลังแขนหัวด้านยาว' },
    { id: 'skull_crusher', name: 'Skull Crusher (EZ-Bar)', th: 'หลังแขน นอนยกบาร์', muscle: 'arms', eq: 'Barbell', cue: 'เอียงต้นแขนไปด้านหลังเล็กน้อย ลดบาร์ลงหลังศีรษะแล้วเหยียดขึ้น' },

    // ท้อง (Core)
    { id: 'cable_crunch', name: 'Cable Crunch', th: 'ท้องบน เคเบิล', muscle: 'core', eq: 'Cable', cue: 'คุกเข่าล็อกสะโพกนิ่ง ม้วนกระดูกสันหลังลง (ไม่ใช่พับแค่สะโพก) หายใจออกตอนหดท้อง' },
    { id: 'hanging_leg_raise', name: 'Hanging Leg Raise', th: 'ยกขาโหนบาร์ ท้องล่าง', muscle: 'core', eq: 'Bodyweight', cue: 'ม้วนก้นขึ้นหาอก (Posterior Pelvic Tilt) ไม่เหวี่ยงตัว คุมขาลงช้าๆ' },
    { id: 'plank', name: 'Plank (วินาที)', th: 'แพลงก์', muscle: 'core', eq: 'Bodyweight', cue: 'ศอกตรงใต้ไหล่ เกร็งก้นและท้อง ไม่แอ่นหลังล่าง หายใจปกติ' },
    { id: 'ab_wheel', name: 'Ab Wheel Rollout', th: 'ลูกกลิ้งหน้าท้อง', muscle: 'core', eq: 'Bodyweight', cue: 'โก่งหลังบนเล็กน้อย เกร็งท้องแน่น กลิ้งออกเท่าที่หลังล่างไม่แอ่นแล้วดึงกลับ' },

    // คาร์ดิโอ (Cardio)
    { id: 'incline_walk', name: 'Incline Treadmill Walk', th: 'เดินชัน ลู่วิ่ง (นาที)', muscle: 'cardio', eq: 'Machine', cue: 'ความชัน 8–12% ความเร็ว 4–5 km/h ไม่เกาะราว เน้นเผาผลาญไขมันโซน 2' },
    { id: 'running', name: 'Running / Jogging', th: 'วิ่ง (นาที)', muscle: 'cardio', eq: 'Bodyweight', cue: 'ลงเท้าเบาใต้ลำตัว แกว่งแขนสบายๆ คุมความเร็วที่ยังพูดเป็นประโยคได้' },
    { id: 'cycling', name: 'Stationary Bike', th: 'ปั่นจักรยาน (นาที)', muscle: 'cardio', eq: 'Machine', cue: 'ปรับเบาะให้เข่างอเล็กน้อยตอนถีบลงสุด รักษาจังหวะรอบขา 75–90 RPM' }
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

  const IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

  const EXERCISE_IMG_MAP = {
    bench_press_bb: 'Barbell_Bench_Press_-_Medium_Grip',
    incline_bench_db: 'Incline_Dumbbell_Press',
    flat_press_db: 'Dumbbell_Bench_Press',
    incline_bench_bb: 'Barbell_Incline_Bench_Press_-_Medium_Grip',
    chest_press_machine: 'Machine_Bench_Press',
    pec_deck: 'Butterfly',
    cable_fly: 'Flat_Bench_Cable_Flyes',
    dips_chest: 'Dips_-_Chest_Version',
    push_up: 'Pushups',
    lat_pulldown: 'Wide-Grip_Lat_Pulldown',
    pull_up: 'Pullups',
    seated_cable_row: 'Seated_Cable_Rows',
    barbell_row: 'Bent_Over_Barbell_Row',
    dumbbell_row: 'One-Arm_Dumbbell_Row',
    tbar_row: 'Lying_T-Bar_Row',
    deadlift_bb: 'Barbell_Deadlift',
    straight_arm_pulldown: 'Rope_Straight-Arm_Pulldown',
    face_pull: 'Face_Pull',
    squat_bb: 'Barbell_Full_Squat',
    leg_press: 'Leg_Press',
    hack_squat: 'Barbell_Hack_Squat',
    rdl_bb: 'Romanian_Deadlift',
    rdl_db: 'Romanian_Deadlift',
    leg_extension: 'Leg_Extensions',
    leg_curl: 'Seated_Leg_Curl',
    bulgarian_split_squat: 'Single-Leg_High_Box_Squat',
    lunges_db: 'Dumbbell_Lunges',
    hip_thrust: 'Barbell_Hip_Thrust',
    calf_raise: 'Standing_Calf_Raises',
    ohp_db: 'Dumbbell_Shoulder_Press',
    ohp_bb: 'Standing_Military_Press',
    shoulder_press_machine: 'Machine_Shoulder_Military_Press',
    lateral_raise_db: 'Side_Lateral_Raise',
    lateral_raise_cable: 'Cable_Seated_Lateral_Raise',
    rear_delt_fly: 'Reverse_Machine_Flyes',
    front_raise: 'Front_Dumbbell_Raise',
    bicep_curl_db: 'Dumbbell_Alternate_Bicep_Curl',
    bicep_curl_bb: 'Barbell_Curl',
    hammer_curl: 'Hammer_Curls',
    incline_curl: 'Alternate_Incline_Dumbbell_Curl',
    preacher_curl: 'Preacher_Curl',
    tricep_pushdown: 'Triceps_Pushdown_-_Rope_Attachment',
    overhead_tricep_ext: 'Cable_Rope_Overhead_Triceps_Extension',
    skull_crusher: 'EZ-Bar_Skullcrusher',
    cable_crunch: 'Cable_Crunch',
    hanging_leg_raise: 'Hanging_Leg_Raise',
    plank: 'Plank',
    ab_wheel: 'Ab_Roller',
    incline_walk: 'Walking_Treadmill',
    running: 'Running_Treadmill',
    cycling: 'Bicycling_Stationary'
  };

  function getExerciseImages(exOrId) {
    const id = typeof exOrId === 'string' ? exOrId : (exOrId && exOrId.id);
    const folder = EXERCISE_IMG_MAP[id];
    if (!folder) return null;
    return {
      start: `${IMG_BASE}/${folder}/0.jpg`,
      end: `${IMG_BASE}/${folder}/1.jpg`
    };
  }

  function renderExerciseDemoBox(ex) {
    const imgs = getExerciseImages(ex);
    const cue = getCueForExercise(ex);
    const imgHtml = imgs
      ? `<div class="relative w-full h-44 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800">
           <img src="${imgs.start}" data-demo-start="${imgs.start}" data-demo-end="${imgs.end}" data-demo-frame="0" alt="${ex.name}" loading="lazy" class="w-full h-full object-cover panhoon-ex-demo">
           <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] text-brand-400 font-medium">ท่าสาธิตอัตโนมัติ</span>
         </div>`
      : '';
    return `
      <div class="space-y-2 pt-1">
        ${imgHtml}
        <div class="text-[11px] text-slate-300 bg-zinc-900/90 border border-zinc-800 rounded-lg p-2.5 leading-relaxed">
          <strong class="text-brand-400">วิธีเล่นที่ถูกต้อง:</strong> ${cue}
        </div>
      </div>
    `;
  }

  function getCueForExercise(ex) {
    if (!ex) return DEFAULT_CUES.chest;
    return ex.cue || DEFAULT_CUES[ex.muscle] || DEFAULT_CUES.chest;
  }

  /**
   * โมเดลกล้ามเนื้อ SVG หน้า-หลัง แบบ Interactive (แตะที่มัดกล้ามเพื่อกรองท่าได้ทันที)
   */
  function renderBodyModelSVG(activeMuscle, clickHandlerName) {
    const active = activeMuscle || 'all';
    const fn = clickHandlerName || 'PanHoonWorkout.setPickerMuscle';
    const fillOf = (m) => (active === m ? '#a3e635' : '#3f3f46');
    const strokeOf = (m) => (active === m ? '#bef264' : '#52525b');
    const opOf = (m) => (active === 'all' || active === m ? '1' : '0.45');
    const part = (m, shape) => `<g class="cursor-pointer transition-opacity" style="opacity:${opOf(m)}" onclick="${fn}('${active === m ? 'all' : m}')">${shape.replace(/FILL/g, fillOf(m)).replace(/STROKE/g, strokeOf(m))}</g>`;

    const frontSvg = `
      <svg viewBox="0 0 120 210" class="w-24 h-40 mx-auto select-none" aria-label="โมเดลกล้ามเนื้อด้านหน้า">
        <!-- Head & Neck -->
        <circle cx="60" cy="18" r="11" fill="#27272a" stroke="#52525b" stroke-width="1.2"/>
        <rect x="55" y="29" width="10" height="7" rx="3" fill="#27272a"/>
        <!-- Shoulders -->
        ${part('shoulders', `
          <ellipse cx="34" cy="45" rx="9" ry="8" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <ellipse cx="86" cy="45" rx="9" ry="8" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
        `)}
        <!-- Chest -->
        ${part('chest', `
          <path d="M41 38 Q50 35 59 40 L59 59 Q48 62 40 55 Z" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <path d="M79 38 Q70 35 61 40 L61 59 Q72 62 80 55 Z" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
        `)}
        <!-- Arms (Biceps & Forearms) -->
        ${part('arms', `
          <rect x="23" y="53" width="11" height="27" rx="5" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="86" y="53" width="11" height="27" rx="5" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="21" y="82" width="9" height="26" rx="4" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="90" y="82" width="9" height="26" rx="4" fill="FILL" stroke="STROKE" stroke-width="1"/>
        `)}
        <!-- Core (Abs) -->
        ${part('core', `
          <rect x="46" y="62" width="12" height="11" rx="3" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="62" y="62" width="12" height="11" rx="3" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="46" y="75" width="12" height="11" rx="3" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="62" y="75" width="12" height="11" rx="3" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="47" y="88" width="26" height="11" rx="4" fill="FILL" stroke="STROKE" stroke-width="1"/>
        `)}
        <!-- Legs (Quads & Calves) -->
        ${part('legs', `
          <path d="M42 104 L58 104 L56 150 L40 148 Z" rx="6" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <path d="M62 104 L78 104 L80 148 L64 150 Z" rx="6" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="42" y="154" width="12" height="40" rx="5" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="66" y="154" width="12" height="40" rx="5" fill="FILL" stroke="STROKE" stroke-width="1"/>
        `)}
      </svg>`;

    const backSvg = `
      <svg viewBox="0 0 120 210" class="w-24 h-40 mx-auto select-none" aria-label="โมเดลกล้ามเนื้อด้านหลัง">
        <!-- Head & Neck -->
        <circle cx="60" cy="18" r="11" fill="#27272a" stroke="#52525b" stroke-width="1.2"/>
        <rect x="55" y="29" width="10" height="7" rx="3" fill="#27272a"/>
        <!-- Rear Shoulders -->
        ${part('shoulders', `
          <ellipse cx="34" cy="45" rx="9" ry="8" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <ellipse cx="86" cy="45" rx="9" ry="8" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
        `)}
        <!-- Back (Traps + Lats + Lower Back) -->
        ${part('back', `
          <polygon points="44,36 76,36 60,55" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <path d="M39 48 L58 56 L56 96 L43 86 Z" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <path d="M81 48 L62 56 L64 96 L77 86 Z" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
        `)}
        <!-- Triceps & Forearms -->
        ${part('arms', `
          <rect x="23" y="53" width="11" height="27" rx="5" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="86" y="53" width="11" height="27" rx="5" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="21" y="82" width="9" height="26" rx="4" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <rect x="90" y="82" width="9" height="26" rx="4" fill="FILL" stroke="STROKE" stroke-width="1"/>
        `)}
        <!-- Glutes, Hamstrings & Calves -->
        ${part('legs', `
          <ellipse cx="50" cy="108" rx="11" ry="10" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <ellipse cx="70" cy="108" rx="11" ry="10" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="41" y="120" width="15" height="32" rx="6" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <rect x="64" y="120" width="15" height="32" rx="6" fill="FILL" stroke="STROKE" stroke-width="1.2"/>
          <ellipse cx="48" cy="172" rx="7" ry="18" fill="FILL" stroke="STROKE" stroke-width="1"/>
          <ellipse cx="72" cy="172" rx="7" ry="18" fill="FILL" stroke="STROKE" stroke-width="1"/>
        `)}
      </svg>`;

    const label = (MUSCLE_GROUPS.find((g) => g.id === active) || { label: 'ทั้งหมด' }).label;
    return `
      <div class="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
        <div class="flex items-center justify-between text-[10px] px-1">
          <span class="text-slate-400">แตะที่มัดกล้ามบนโมเดลเพื่อกรองท่า</span>
          <span class="text-brand-400 font-semibold">กำลังเลือก: ${label}</span>
        </div>
        <div class="grid grid-cols-2 gap-2 items-center">
          <div class="text-center">
            ${frontSvg}
            <div class="text-[10px] text-slate-500 -mt-1">ด้านหน้า</div>
          </div>
          <div class="text-center">
            ${backSvg}
            <div class="text-[10px] text-slate-500 -mt-1">ด้านหลัง</div>
          </div>
        </div>
      </div>
    `;
  }

  const api = { MUSCLE_GROUPS, EXERCISES, DEFAULT_ROUTINES, getCueForExercise, getExerciseImages, renderExerciseDemoBox, renderBodyModelSVG };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonExercises = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
