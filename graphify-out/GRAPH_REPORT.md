# Graph Report - kalguroo-app  (2026-12-22)

## Corpus Check
- 25 files · ~41,071 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: (none) 1)

## Summary
- 133 nodes · 234 edges · 12 communities (11 shown, 1 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `143035b9`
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
- auth.test.mjs
- CalSnap บน iPhone: แจ้งเตือนมื้ออาหาร และบันทึกมื้อด้วย Action Button
- ตั้งค่า Google Login (ทำครั้งเดียว)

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
- `Task 3: ใช้ตัวตนในทุก endpoint` --references--> `consumeQuota()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_auth.js
- `File Structure` --references--> `clientIp()`  [INFERRED]
  docs/superpowers/plans/2026-12-08-google-login.md → api/_guard.js

## Import Cycles
- None detected.

## Communities (12 total, 1 thin omitted)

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
Cohesion: 0.13
Nodes (14): File Structure, Global Constraints, Google Login Implementation Plan, Review Focus, Task 1: ด่าน iPhone (หน้าทดลอง login), Task 2: ตัวตนและโควตาฝั่งเซิร์ฟเวอร์, Task 3: ใช้ตัวตนในทุก endpoint, Task 4: ฝั่งแอป (+6 more)

### Community 5 - "analyze.js"
Cohesion: 0.28
Nodes (13): config, handler(), consumeQuota(), config, handler(), pipeGeminiStream(), clientIp(), GEMINI_ATTEMPT_MS (+5 more)

### Community 6 - "endpoints.test.mjs"
Cohesion: 0.18
Nodes (8): getThaiDateShort(), handler(), widgetCache, call(), calls, friend, mockRes(), owner

### Community 7 - "identify"
Cohesion: 0.28
Nodes (16): base(), deny(), identify(), OWNER, handler(), config, handler(), bangkokNow() (+8 more)

### Community 8 - "CalSnap: Google login และแยกข้อมูลรายคน"
Cohesion: 0.12
Nodes (16): CalSnap: Google login และแยกข้อมูลรายคน, ควรรู้, งานที่เจ้าของต้องทำเอง, ฐานข้อมูล, ด่านแรก: ลองบน iPhone ก่อนทำที่เหลือ, ถือว่าล้มเหลว ถ้า, ทำไม, ทดสอบ (+8 more)

### Community 9 - "auth.test.mjs"
Cohesion: 0.25
Nodes (4): bearer, calls, json(), stub()

### Community 10 - "CalSnap บน iPhone: แจ้งเตือนมื้ออาหาร และบันทึกมื้อด้วย Action Button"
Cohesion: 0.25
Nodes (7): 1. แจ้งเตือนมื้ออาหาร (พร้อมแคลอรี่ที่เหลือ), 2. บันทึกมื้อด้วยรูป (ผูกกับ Action Button), CalSnap บน iPhone: แจ้งเตือนมื้ออาหาร และบันทึกมื้อด้วย Action Button, ผูกกับปุ่ม, มื้อที่บันทึกจาก Shortcut ไปอยู่ที่ไหน, แก้ปัญหา, แบบพิมพ์ข้อความ (ไม่ถ่ายรูป)

### Community 11 - "ตั้งค่า Google Login (ทำครั้งเดียว)"
Cohesion: 0.33
Nodes (5): 1. Google Cloud — https://console.cloud.google.com, 2. Supabase — https://supabase.com/dashboard/project/fhbyqjqzktbtsirbksax, 3. ก่อนเปิดใช้จริง, ตั้งค่า Google Login (ทำครั้งเดียว), เพิ่ม / ลบคน

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `main()` connect `File Structure` to `CalSnap: Google login และแยกข้อมูลรายคน`?**
  _High betweenness centrality (0.177) - this node is a cross-community bridge._
- **Should `File Structure` be split into smaller, more focused modules?**
  _Cohesion score 0.13071895424836602 - nodes in this community are weakly interconnected._
- **Why does `ฝั่งเซิร์ฟเวอร์` connect `CalSnap: Google login และแยกข้อมูลรายคน` to `File Structure`?**
  _High betweenness centrality (0.155) - this node is a cross-community bridge._
- **Should `CalSnap: Google login และแยกข้อมูลรายคน` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._