# Interactive Telegram Bot (Long Polling) Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Turn the Telegram bot into a bidirectional assistant that receives commands (`/spesa`, `/scadenze`, `/aggiungi`, `/dispensa`) and lets the user check off grocery items directly via inline keyboard buttons without needing any public ports or webhooks.

**Architecture:** A lightweight Long Polling engine using native Node.js `fetch` against Telegram's `getUpdates` API. The connection is initiated outbound from inside the user's private VM network. Security is enforced by verifying `chat.id` against the configured user chat ID.

**Tech Stack:** Node.js (ESM), Express, SQLite (`DatabaseSync`), Telegram Bot API (getUpdates, sendMessage, editMessageText, answerCallbackQuery).

---

### Task 1: Telegram Long Polling Engine & Message Handler
**Files:**
- Create: `src/server/services/telegramPolling.ts`
- Modify: `src/server/services/telegramBot.ts` (helper for inline buttons and callback answer)
- Test: `tests/server/telegramPolling.test.ts`

### Task 2: Server Startup & Live Settings Integration
**Files:**
- Modify: `src/server/services/telegramScheduler.ts` (manage lifecycle of polling + scheduler)
- Modify: `src/server/index.ts` (start polling on boot)
- Modify: `src/server/routes/settings.ts` (restart polling when telegram credentials change)
- Modify: `src/server/routes/telegram.ts` (add polling status endpoint)

### Task 3: Client Settings UI Enhancement
**Files:**
- Modify: `src/client/src/components/SettingsView.tsx` (show list of available commands and polling status badge)
- Test: `tests/client/SettingsView.test.tsx`

### Task 4: Verification & Git Commit
- Run full test suite (`npm test`)
- Run build (`npm run build`)
- Git commit and push to `origin/main`
