# Graph Report - kalguroo-app  (2026-12-25)

## Corpus Check
- 31 files · ~59,422 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: (none) 1)

## Summary
- 219 nodes · 423 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 46 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4e7399df`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- manifest.json
- vercel.json
- workout.js
- File Structure
- sw.js
- analyze.js
- endpoints.test.mjs
- identify
- CalSnap: Google login และแยกข้อมูลรายคน
- package.json
- CalSnap บน iPhone: แจ้งเตือนมื้ออาหาร และบันทึกมื้อด้วย Action Button
- ตั้งค่า Google Login (ทำครั้งเดียว)
- adaptive-tdee.js
- exercises.js
- muscle-map.js

## God Nodes (most connected - your core abstractions)
1. `renderWorkoutView()` - 29 edges
2. `identify()` - 20 edges
3. `storeConfig()` - 13 edges
4. `loadActive()` - 12 edges
5. `saveActive()` - 11 edges
6. `finishWorkout()` - 11 edges
7. `CalSnap: Google login และแยกข้อมูลรายคน` - 11 edges
8. `consumeQuota()` - 10 edges
9. `getRow()` - 9 edges
10. `handler()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Task 2: ตัวตนและโควตาฝั่งเซิร์ฟเวอร์` --references--> `storeConfig()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_store.js
- `ฝั่งเซิร์ฟเวอร์` --references--> `main()`  [INFERRED]
  docs/superpowers/specs/2026-12-08-google-login-design.md → scripts/scrape_7eleven.js
- `Task 3: ใช้ตัวตนในทุก endpoint` --references--> `identify()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_auth.js
- `Task 3: ใช้ตัวตนในทุก endpoint` --references--> `consumeQuota()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_auth.js
- `File Structure` --references--> `clientIp()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_guard.js

## Import Cycles
- None detected.

## Communities (15 total, 2 thin omitted)

### Community 0 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, display, icons, id, name, orientation, prefer_related_applications, scope (+3 more)

### Community 1 - "vercel.json"
Cohesion: 0.50
Nodes (3): cleanUrls, crons, regions

### Community 2 - "workout.js"
Cohesion: 0.11
Nodes (51): addCustomExercise(), addSet(), adjustRestTimer(), adjustRoutineExSets(), calcEpley1RM(), cancelNativeRestNotification(), cancelWorkout(), closeExercisePicker() (+43 more)

### Community 3 - "File Structure"
Cohesion: 0.13
Nodes (14): File Structure, Global Constraints, Google Login Implementation Plan, Review Focus, Task 1: ด่าน iPhone (หน้าทดลอง login), Task 2: ตัวตนและโควตาฝั่งเซิร์ฟเวอร์, Task 3: ใช้ตัวตนในทุก endpoint, Task 4: ฝั่งแอป (+6 more)

### Community 5 - "analyze.js"
Cohesion: 0.20
Nodes (16): config, handler(), consumeQuota(), config, handler(), pipeGeminiStream(), clientIp(), GEMINI_ATTEMPT_MS (+8 more)

### Community 6 - "endpoints.test.mjs"
Cohesion: 0.11
Nodes (12): getThaiDateShort(), handler(), widgetCache, bearer, calls, json(), stub(), call() (+4 more)

### Community 7 - "identify"
Cohesion: 0.28
Nodes (16): base(), deny(), identify(), OWNER, handler(), config, handler(), bangkokNow() (+8 more)

### Community 8 - "CalSnap: Google login และแยกข้อมูลรายคน"
Cohesion: 0.12
Nodes (16): CalSnap: Google login และแยกข้อมูลรายคน, ควรรู้, งานที่เจ้าของต้องทำเอง, ฐานข้อมูล, ด่านแรก: ลองบน iPhone ก่อนทำที่เหลือ, ถือว่าล้มเหลว ถ้า, ทำไม, ทดสอบ (+8 more)

### Community 9 - "package.json"
Cohesion: 0.11
Nodes (17): dependencies, @capacitor/cli, @capacitor/core, @capacitor/haptics, @capacitor/ios, @capacitor/local-notifications, @capacitor/status-bar, description (+9 more)

### Community 10 - "CalSnap บน iPhone: แจ้งเตือนมื้ออาหาร และบันทึกมื้อด้วย Action Button"
Cohesion: 0.25
Nodes (7): 1. แจ้งเตือนมื้ออาหาร (พร้อมแคลอรี่ที่เหลือ), 2. บันทึกมื้อด้วยรูป (ผูกกับ Action Button), CalSnap บน iPhone: แจ้งเตือนมื้ออาหาร และบันทึกมื้อด้วย Action Button, ผูกกับปุ่ม, มื้อที่บันทึกจาก Shortcut ไปอยู่ที่ไหน, แก้ปัญหา, แบบพิมพ์ข้อความ (ไม่ถ่ายรูป)

### Community 11 - "ตั้งค่า Google Login (ทำครั้งเดียว)"
Cohesion: 0.33
Nodes (5): 1. Google Cloud — https://console.cloud.google.com, 2. Supabase — https://supabase.com/dashboard/project/fhbyqjqzktbtsirbksax, 3. ก่อนเปิดใช้จริง, ตั้งค่า Google Login (ทำครั้งเดียว), เพิ่ม / ลบคน

### Community 12 - "adaptive-tdee.js"
Cohesion: 0.70
Nodes (4): computeAdaptiveTDEE(), formatDateUTC(), goalOffsetFromMode(), parseDateUTC()

### Community 13 - "exercises.js"
Cohesion: 0.47
Nodes (3): getCueForExercise(), getMuscleTargetsForExercise(), renderExerciseDemoBox()

## Knowledge Gaps
- **6 isolated node(s):** `@capacitor/cli`, `@capacitor/core`, `@capacitor/haptics`, `@capacitor/ios`, `@capacitor/local-notifications` (+1 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 86 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `main()` connect `File Structure` to `CalSnap: Google login และแยกข้อมูลรายคน`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **What connects `@capacitor/cli`, `@capacitor/core`, `@capacitor/haptics` to the rest of the system?**
  _6 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `workout.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10831586303284417 - nodes in this community are weakly interconnected._
- **Why does `ฝั่งเซิร์ฟเวอร์` connect `CalSnap: Google login และแยกข้อมูลรายคน` to `File Structure`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `File Structure` be split into smaller, more focused modules?**
  _Cohesion score 0.13071895424836602 - nodes in this community are weakly interconnected._
- **Should `endpoints.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.1067193675889328 - nodes in this community are weakly interconnected._
- **Should `CalSnap: Google login และแยกข้อมูลรายคน` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._