// PanHoon Mascot Coach ("น้องปั้น"): pure contextual message & celebration helper
(function (root) {
  'use strict';

  const MASCOT_POSES = Object.freeze({
    default: '/assets/mascot/panhoon-logo-nobg.png',
    wave: '/assets/mascot/mascot-wave-nobg.png',
    flex: '/assets/mascot/mascot-flex-nobg.png',
    cheer: '/assets/mascot/mascot-cheer-nobg.png'
  });

  function withPose(payload, pose) {
    const key = Object.prototype.hasOwnProperty.call(MASCOT_POSES, pose) ? pose : 'default';
    return Object.assign({}, payload, { pose: key, poseSrc: MASCOT_POSES[key] });
  }

  function getMascotContextMessage(state) {
    const s = state && typeof state === 'object' ? state : {};
    const totalCal = Math.max(0, Number(s.totalCal) || 0);
    const goalCal = Math.max(0, Number(s.goalCal) || 0);
    const totalProtein = Math.max(0, Number(s.totalProtein) || 0);
    const targetProtein = Math.max(0, Number(s.targetProtein) || 0);
    const waterMl = Math.max(0, Number(s.waterMl) || 0);
    const waterTargetMl = Math.max(0, Number(s.waterTargetMl) || 0);
    const mealCount = Math.max(0, Number(s.mealCount) || 0);
    const hasWorkoutToday = !!s.hasWorkoutToday;
    const hour = Number.isFinite(Number(s.hour)) ? Number(s.hour) : 12;

    if (mealCount === 0 && hour < 11) {
      return withPose({
        mood: 'greet',
        bubble: 'มื้อแรกพร้อมยัง? เริ่มปั้นหุ่นกัน',
        prompt: 'ช่วยแนะนำมื้อเช้าโปรตีนสูงทำง่ายหรือหาซื้อง่ายให้หน่อย'
      }, 'wave');
    }

    if (mealCount === 0) {
      return withPose({
        mood: 'nudge',
        bubble: 'วันนี้ยังไม่ได้จดมื้อเลย เริ่มกันไหม',
        prompt: 'วันนี้ยังไม่ได้เริ่มจดอาหาร ช่วยวางแผนมื้อที่เหลือของวันให้เข้าเป้าหน่อย'
      }, 'wave');
    }

    if (hasWorkoutToday && targetProtein > 0 && totalProtein < targetProtein * 0.75) {
      const deficitP = Math.max(1, Math.round(targetProtein - totalProtein));
      return withPose({
        mood: 'workout',
        bubble: `วันนี้เวทมา เติมโปรตีนอีก ${deficitP}g นะ`,
        prompt: `วันนี้เพิ่งเล่นเวทมา ตอนนี้โปรตีนยังขาดอีก ${deficitP}g ช่วยแนะนำมื้อหลังเวทภายในแคลที่เหลือให้หน่อย`
      }, 'flex');
    }

    if (goalCal > 0 && totalCal > goalCal * 1.05) {
      return withPose({
        mood: 'calm',
        bubble: 'เกินเป้านิดหน่อย พรุ่งนี้ปรับใหม่ได้',
        prompt: 'วันนี้แคลอรี่เกินเป้าไปแล้วนิดหน่อย ช่วยแนะนำวิธีปรับมื้อพรุ่งนี้แบบไม่กดดันให้หน่อย'
      }, 'default');
    }

    if (goalCal > 0 && totalCal >= goalCal * 0.85 && totalCal <= goalCal * 1.05) {
      return withPose({
        mood: 'proud',
        bubble: 'เป๊ะมาก วันนี้คุมแคลเนียนสุดๆ',
        prompt: 'วันนี้กินใกล้ครบเป้าพอดี ช่วยสรุปจุดแข็งและสิ่งที่ควรเสริมพรุ่งนี้ให้หน่อย'
      }, 'cheer');
    }

    if (hour >= 13 && targetProtein > 0 && totalProtein < targetProtein * 0.55) {
      const deficitP = Math.max(1, Math.round(targetProtein - totalProtein));
      return withPose({
        mood: 'protein',
        bubble: `โปรตีนขาดอีก ${deficitP}g หาเมนูเติมไหม`,
        prompt: `ตอนนี้โปรตีนยังขาดอีก ${deficitP}g ช่วยแนะนำเมนูโปรตีนสูงภายในแคลที่เหลือของวันนี้ให้หน่อย`
      }, 'flex');
    }

    if (hour >= 12 && waterTargetMl > 0 && waterMl < waterTargetMl * 0.4) {
      return withPose({
        mood: 'water',
        bubble: 'จิบน้ำอีกนิด เผาผลาญจะได้ลื่น',
        prompt: 'วันนี้ดื่มน้ำน้อยไปหน่อย มีทริคดื่มน้ำให้ครบเป้าแบบไม่ลืมไหม'
      }, 'default');
    }

    const remCal = Math.max(0, Math.round(goalCal - totalCal));
    return withPose({
      mood: 'ready',
      bubble: `เหลืออีก ${remCal.toLocaleString()} kcal ถามน้องปั้นได้`,
      prompt: 'ช่วยแนะนำเมนูมื้อถัดไปตามโควต้าแคลอรี่และสารอาหารที่เหลือของวันนี้ให้หน่อย'
    }, 'default');
  }

  function getCelebrationPose(eventType) {
    const pose = eventType === 'protein_hit' ? 'flex' : 'cheer';
    return { pose, poseSrc: MASCOT_POSES[pose] };
  }

  function getCelebrationMessage(eventType) {
    switch (eventType) {
      case 'first_meal':
        return 'เยี่ยมเลย ประเดิมมื้อแรกของวันแล้ว';
      case 'meal_saved':
        return 'จดเรียบร้อย ปั้นหุ่นต่อกันเลย';
      case 'protein_hit':
        return 'โปรตีนครบเป้าแล้ว กล้ามต้องมา';
      case 'water_hit':
        return 'ดื่มน้ำครบเป้า 100% แล้ว สดชื่นมาก';
      default:
        return 'เยี่ยมมาก ปั้นหุ่นต่อกันเลย';
    }
  }

  const api = {
    MASCOT_POSES,
    getMascotContextMessage,
    getCelebrationPose,
    getCelebrationMessage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PanHoonMascot = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
