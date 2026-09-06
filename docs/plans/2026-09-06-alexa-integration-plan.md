# Alexa Voice Assistant Integration Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Allow users to add items to their Pantry App shopping list using Amazon Echo / Alexa devices via a secure API endpoint and custom Alexa Skill.

**Architecture:** Express endpoint `POST /api/alexa/shopping-list` protected by an API key stored in `settings`, auto-categorizing items into `shopping_list`. Settings UI allows enabling/disabling the integration, viewing/regenerating the key, and copying the ready-to-use Alexa-hosted Node.js code and interaction model.

**Tech Stack:** Node.js, Express, TypeScript, SQLite (better-sqlite3), React, Tailwind CSS, Vitest.

---

### Task 1: Backend Settings & Alexa API Key Management

**Files:**
- Modify: `src/server/db/settings.ts`
- Modify: `src/server/routes/settings.ts`
- Test: `tests/server/alexaSettings.test.ts`

**Step 1: Write the failing test**
Create `tests/server/alexaSettings.test.ts` testing retrieval, generation, and updating of `alexa_api_key` and `alexa_enabled`.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/alexaSettings.test.ts`

**Step 3: Implement minimal code**
Update settings logic to guarantee an `alexa_api_key` exists (or generates a secure random hex key if not present) and supports `alexa_enabled`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/alexaSettings.test.ts`

**Step 5: Commit**
`git add tests/server/alexaSettings.test.ts src/server/db/settings.ts src/server/routes/settings.ts`
`git commit -m "feat: alexa api key and enablement settings"`

---

### Task 2: Alexa Shopping List API Endpoint (`POST /api/alexa/shopping-list`)

**Files:**
- Create: `src/server/routes/alexa.ts`
- Modify: `src/server/app.ts`
- Test: `tests/server/alexa.test.ts`

**Step 1: Write the failing test**
Create `tests/server/alexa.test.ts` testing:
- Missing or invalid API key returns 401 Unauthorized.
- Disabled integration returns 403 Forbidden.
- Missing `item` returns 400 Bad Request.
- Valid request creates shopping item with auto-inferred category and returns 200 with friendly voice message.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/alexa.test.ts`

**Step 3: Implement minimal code**
Create `src/server/routes/alexa.ts` with router handling `POST /shopping-list`, checking `x-api-key` header and query param, calling `createShoppingItem` with `inferCategory(item)`, and register router in `src/server/app.ts`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/alexa.test.ts`

**Step 5: Commit**
`git add src/server/routes/alexa.ts src/server/app.ts tests/server/alexa.test.ts`
`git commit -m "feat: alexa shopping list api endpoint with api key security"`

---

### Task 3: Alexa Skill Artifacts & Documentation

**Files:**
- Create: `docs/alexa/interaction-model.json`
- Create: `docs/alexa/index.js`
- Create: `docs/alexa/README.md`

**Step 1: Create Alexa Interaction Model**
Define `AggiungiSpesaIntent` with `{prodotto}` slot and Italian sample utterances ("aggiungi {prodotto}", "metti {prodotto} nella lista", etc.).

**Step 2: Create Alexa-hosted Node.js Skill Lambda code**
Provide complete `index.js` for Alexa Skill handler using `ask-sdk-core` that calls the Pantry App endpoint and outputs natural speech.

**Step 3: Create Setup Guide README**
Provide step-by-step setup guide for developer.amazon.com and Tailscale Funnel.

**Step 4: Commit**
`git add docs/alexa/`
`git commit -m "docs: ready-to-use alexa skill assets and setup guide"`

---

### Task 4: Frontend SettingsView Alexa Integration Card

**Files:**
- Modify: `src/client/src/api.ts`
- Modify: `src/client/src/components/SettingsView.tsx`
- Test: `tests/client/SettingsView.test.tsx`

**Step 1: Write or update test**
Add test in `tests/client/SettingsView.test.tsx` ensuring Alexa integration controls (toggle, API key, regenerate button) render and behave as expected.

**Step 2: Run test to verify failure/update**
Run: `npm test tests/client/SettingsView.test.tsx`

**Step 3: Implement Frontend UI in SettingsView**
Add Alexa card in `SettingsView.tsx` with:
- Enable/disable toggle
- API key input with Copy and Regenerate buttons
- Alexa endpoint URL helper
- Interactive buttons to copy Lambda code and Interaction Model
- Quick instructions accordion/box

**Step 4: Run test to verify it passes**
Run: `npm test tests/client/SettingsView.test.tsx`

**Step 5: Commit**
`git add src/client/src/api.ts src/client/src/components/SettingsView.tsx tests/client/SettingsView.test.tsx`
`git commit -m "feat: frontend settings for alexa voice assistant integration"`

---

### Task 5: Full Verification, Production Build & Push

**Step 1: Run full test suite**
Run: `npm test` (all tests passing)

**Step 2: Run production build**
Run: `npm run build`

**Step 3: Update `docs/plans/task.md`**
Mark Task 18 as Done.

**Step 4: Commit and push**
`git push origin main`
