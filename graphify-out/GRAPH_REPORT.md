# Graph Report - kalguroo-app  (2026-12-23)

## Corpus Check
- 28 files · ~44,642 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: (none) 1)

## Summary
- 156 nodes · 258 edges · 13 communities (12 shown, 1 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 10 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a6d42349`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- manifest.json
- vercel.json
- api/products.js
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

## God Nodes (most connected - your core abstractions)
1. `identify()` - 20 edges
2. `storeConfig()` - 13 edges
3. `CalSnap: Google login และแยกข้อมูลรายคน` - 11 edges
4. `consumeQuota()` - 10 edges
5. `getRow()` - 9 edges
6. `handler()` - 9 edges
7. `File Structure` - 8 edges
8. `isRateLimited()` - 7 edges
9. `computeSummary()` - 7 edges
10. `handler()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `Task 2: ตัวตนและโควตาฝั่งเซิร์ฟเวอร์` --references--> `storeConfig()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_store.js
- `ฝั่งเซิร์ฟเวอร์` --references--> `main()`  [INFERRED]
  docs/superpowers/specs/2026-12-08-google-login-design.md → scripts/scrape_7eleven.js
- `Task 3: ใช้ตัวตนในทุก endpoint` --references--> `identify()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_auth.js
- `Global Constraints` --references--> `main()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → scripts/scrape_7eleven.js
- `Task 1: ด่าน iPhone (หน้าทดลอง login)` --references--> `main()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → scripts/scrape_7eleven.js

## Import Cycles
- None detected.

## Communities (13 total, 1 thin omitted)

### Community 0 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, display, icons, id, name, orientation, prefer_related_applications, scope (+3 more)

### Community 1 - "vercel.json"
Cohesion: 0.50
Nodes (3): cleanUrls, crons, regions

### Community 2 - "api/products.js"
Cohesion: 0.60
Nodes (3): handler(), matchOfficialProduct(), OFFICIAL_PRODUCTS

### Community 3 - "File Structure"
Cohesion: 0.18
Nodes (9): Global Constraints, Google Login Implementation Plan, Review Focus, Task 1: ด่าน iPhone (หน้าทดลอง login), DATA_FILE, __dirname, __filename, main() (+1 more)

### Community 5 - "analyze.js"
Cohesion: 0.20
Nodes (18): config, handler(), consumeQuota(), config, handler(), pipeGeminiStream(), clientIp(), GEMINI_ATTEMPT_MS (+10 more)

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

## Knowledge Gaps
- **6 isolated node(s):** `@capacitor/cli`, `@capacitor/core`, `@capacitor/haptics`, `@capacitor/ios`, `@capacitor/local-notifications` (+1 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 82 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `main()` connect `File Structure` to `CalSnap: Google login และแยกข้อมูลรายคน`?**
  _High betweenness centrality (0.128) - this node is a cross-community bridge._
- **What connects `@capacitor/cli`, `@capacitor/core`, `@capacitor/haptics` to the rest of the system?**
  _6 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `endpoints.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.1067193675889328 - nodes in this community are weakly interconnected._
- **Why does `ฝั่งเซิร์ฟเวอร์` connect `CalSnap: Google login และแยกข้อมูลรายคน` to `File Structure`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **Should `CalSnap: Google login และแยกข้อมูลรายคน` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._