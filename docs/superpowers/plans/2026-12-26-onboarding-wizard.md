# Multi-Step Onboarding Wizard Implementation Plan

**Goal:** Build a smooth 1-question-per-screen onboarding wizard (7 inputs + 1 summary screen) for new/non-onboarded users, backed by a testable pure-logic module `js/onboarding.js`, plus reset non-admin users' onboarding state on Supabase.

**Architecture:** Extract pure calculation, validation, default-goal recommendation, and `shouldShowOnboarding` logic into `js/onboarding.js` (UMD/dual browser+ESM pattern or plain ESM imported by tests and loaded cleanly via script/module). Render `#onboardingWizard` full-screen overlay in `index.html` with Web Animations API slide transitions, accessible multi-step form semantics (`aria-current="step"`, `<progress>`, focus movement on step change, `inputmode="decimal"`/`numeric`, `font-size >= 16px` for iOS no-zoom).

**Spec:** `docs/superpowers/specs/2026-12-26-onboarding-wizard-design.md`

## Tasks
- [ ] **Task 1 (TDD):** Write failing tests in `tests/onboarding.test.mjs` -> implement `js/onboarding.js` (`computeOnboardingPlan`, `suggestGoalMode`, `validateStepValue`, `shouldShowOnboarding`) -> verify all tests pass.
- [ ] **Task 2 (UI & Integration):** Add `#onboardingWizard` overlay & CSS in `index.html`, load `js/onboarding.js`, add "ตั้งค่าเริ่มต้นใหม่ (Onboarding)" button in Health Settings page, preserve `onboardingCompleted` inside `calculateBmrTdee`, trigger wizard from `pullSync` for new/un-onboarded users, save profile + goal + initial weight + `pushSync()` on completion, and cache `/js/onboarding.js` + bump `sw.js` to `calsnap-v20`.
- [ ] **Task 3 (Supabase Reset):** Inspect & reset non-admin `calsnap_backup` rows on Supabase (set `onboardingCompleted: false` or clear empty default row without deleting any real meals) so non-admin users see the new onboarding wizard on next open.
- [ ] **Task 4 (Verify & Deploy):** Run full test suite (`node --test tests/*.test.mjs`), syntax check `index.html`, commit & push to `origin main`, and confirm live Vercel deployment `READY`.
