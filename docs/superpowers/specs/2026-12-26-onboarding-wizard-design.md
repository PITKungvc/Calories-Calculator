# CalSnap: Multi-Step Personal Info Onboarding Wizard (1 หน้าต่อ 1 ข้อมูล)

## ทำไม
ผู้ใช้ใหม่ที่เพิ่งล็อกอินเข้ามาครั้งแรกยังใช้ค่าเริ่มต้นคงที่ (อายุ 25, สูง 175, หนัก 70) ทำให้เป้าหมายแคลอรี่/TDEE ไม่ตรงกับร่างกายจริง การมีหน้าต้อนรับทีละขั้นแบบแอปฟิตเนสช่วยให้ผู้ใช้กรอกข้อมูลครบได้ง่ายและเห็นแผนแคลอรี่ส่วนตัวทันที

## เป้าหมาย
- แสดง Full-screen Onboarding Wizard อัตโนมัติหลังล็อกอินผ่านสิทธิ์สำหรับผู้ใช้ใหม่ (และผู้ใช้ที่ไม่ใช่ admin ที่ยังไม่มี `onboardingCompleted: true`)
- ถามข้อมูลทีละ 1 หน้า พร้อมแอนิเมชันสไลด์ซ้าย/ขวา, progress bar, ปุ่มย้อนกลับ, และการตรวจค่าที่กรอก (validation)
- ครอบคลุม 7 ข้อมูลจำเป็น + 1 หน้าสรุปแผนส่วนตัว: เพศ → อายุ → ส่วนสูง → น้ำหนักปัจจุบัน → น้ำหนักเป้าหมาย → จำนวนวันที่ออกกำลังกาย → เป้าหมายการกิน → หน้าสรุป (BMR, TDEE, แคลอรี่เป้าหมาย/วัน, โปรตีนแนะนำ/วัน, ระยะเวลาคาดการณ์)
- บันทึกเข้า `calsnap_user_profile` (พร้อม `onboardingCompleted: true`), ตั้ง `config.goal`, บันทึกน้ำหนักเริ่มต้นลง `calsnap_v1_weights` (ถ้ายังไม่มีของวันนี้), และ sync ขึ้น Supabase
- เพิ่มปุ่ม "ตั้งค่าเริ่มต้นใหม่ (Onboarding)" ในหน้า `เป้าหมายสุขภาพ & TDEE` เพื่อให้เจ้าของ/ผู้ใช้เดิมเปิดมาทำใหม่ได้ทุกเมื่อ
- รีเซ็ตสถานะ onboarding สำหรับผู้ใช้ที่ไม่ใช่ admin บน Supabase เพื่อให้ลองขั้นตอนใหม่ได้ทันทีโดยไม่ลบประวัติมื้ออาหารที่เคยบันทึกไว้

## แนวทางที่เลือก
- แยกฟังก์ชันคำนวณ/ตรวจข้อมูล/ตัดสินใจแสดง onboarding ไว้ในโมดูล `js/onboarding.js` (ใช้งานร่วมกันระหว่าง browser และ unit test `tests/onboarding.test.mjs`)
- ใส่ Full-screen Overlay `#onboardingWizard` ใน `index.html` ใช้ Web Animations API สำหรับการสไลด์ซ้าย–ขวา (ลื่นทั้ง iOS Safari 18.7/26.5 และ Chrome, รองรับ `prefers-reduced-motion`)

## ทดสอบ
- Unit tests (`tests/onboarding.test.mjs`): คำนวณ BMR/TDEE/targetDailyCalories/proteinGoal/projection ครบทุกกรณี, แนะนำ `goalMode` อัตโนมัติตามน้ำหนักปัจจุบันเทียบเป้าหมาย, validation ค่าช่วงอายุ/ส่วนสูง/น้ำหนัก, และเงื่อนไข `shouldShowOnboarding` (owner มีข้อมูลไม่แสดง, ผู้ใช้ใหม่แสดง, non-owner ที่ยังไม่มี `onboardingCompleted: true` แสดง)
- รันชุดเทสต์ทั้งหมด (`node --test tests/*.test.mjs`) + ตรวจ syntax `index.html` + ยืนยัน Vercel deploy `READY`
