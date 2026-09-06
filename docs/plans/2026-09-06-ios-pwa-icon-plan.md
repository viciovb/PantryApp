# iOS & PWA App Icon Redesign Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Create a high-quality, modern "Modern Emerald Pantry" app icon and deliver native iOS (`apple-touch-icon.png`) and PWA (`pwa-192x192.png`, `pwa-512x512.png`) asset files to make the Home Screen shortcut on iPhone visually appealing and conformant with Apple HIG.

**Architecture:** Master SVG vector (`icon.svg`) with full-bleed emerald/teal gradient, modern pantry cabinet emblem with warm accents, rendered to sharp 180x180, 192x192, and 512x512 PNGs via macOS native WebKit rasterizer and `sips`. Integrated into `index.html` and `manifest.webmanifest`.

**Tech Stack:** SVG, macOS WebKit Quartz/sips, HTML5, PWA Web Manifest, Vitest.

---

### Task 1: Create Modern Emerald Pantry Vector (`icon.svg`)
**Files:**
- Modify: `src/client/public/icon.svg`

**Step 1:** Create full-bleed 512x512 SVG with emerald/teal gradient, subtle top highlight, modern pantry arched cabinet silhouette, glowing jars, and eco sprout.
**Step 2:** Inspect SVG file to ensure valid XML tags and viewBox 0 0 512 512 without pre-clipped corners.
**Step 3:** Commit `src/client/public/icon.svg`.

---

### Task 2: Generate High-Resolution PNG Assets for iOS & Android
**Files:**
- Create: `src/client/public/apple-touch-icon.png` (180x180)
- Create: `src/client/public/pwa-192x192.png` (192x192)
- Create: `src/client/public/pwa-512x512.png` (512x512)

**Step 1:** Rasterize `icon.svg` at 512x512 with `qlmanage`.
**Step 2:** Resize with `sips` into 180x180 (`apple-touch-icon.png`), 192x192 (`pwa-192x192.png`), and 512x512 (`pwa-512x512.png`).
**Step 3:** Verify pixel dimensions using `sips -g pixelWidth -g pixelHeight`.
**Step 4:** Commit generated PNG assets.

---

### Task 3: Update `index.html` and `manifest.webmanifest`
**Files:**
- Modify: `src/client/index.html`
- Modify: `src/client/public/manifest.webmanifest`

**Step 1:** Update `index.html` line 13 to `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`.
**Step 2:** Update `manifest.webmanifest` to declare `pwa-192x192.png`, `pwa-512x512.png`, and `icon.svg`.
**Step 3:** Commit changes.

---

### Task 4: Update PWA Test Suite
**Files:**
- Modify: `tests/client/pwa.test.ts`

**Step 1:** Add test assertions verifying `apple-touch-icon.png`, `pwa-192x192.png`, and `pwa-512x512.png` exist on disk.
**Step 2:** Add assertions verifying `index.html` references `/apple-touch-icon.png` and `manifest.webmanifest` references the PNG icons.
**Step 3:** Run `npm test tests/client/pwa.test.ts` to verify tests pass.
**Step 4:** Commit test updates.

---

### Task 5: Full Verification, Task Tracker Update & GitHub Push
**Step 1:** Run `npm test` across all test suites.
**Step 2:** Run `npm run build` to ensure assets are copied into `dist/client/`.
**Step 3:** Update `docs/plans/task.md` (add Task 20).
**Step 4:** `git push origin main`.
