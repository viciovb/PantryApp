# Telegram Voice & Natural Language AI Pantry Assistant Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Enable users to update, partially consume (e.g. subtracting 100g from 500g), add, and query pantry items via Telegram using natural language text and voice messages, powered by Google Gemini and OpenAI.

**Architecture:** A unified AI service (`pantryAiAssistant.ts`) supports both Gemini (direct audio/text multimodal processing) and OpenAI (Whisper + GPT-4o). A mathematical unit conversion engine (`unitConverter.ts`) handles compatible unit arithmetic (`g` <-> `kg`, `ml` <-> `l`). The Telegram polling engine downloads `.ogg` voice notes, dispatches them to the AI engine, applies mutations to SQLite, and provides interactive inline buttons when products reach zero stock.

**Tech Stack:** TypeScript, Node.js, Express, SQLite (better-sqlite3), `@google/generative-ai`, OpenAI REST API, Vitest.

---

### Task 1: Unit Conversion & Mathematical Arithmetic Engine

**Files:**
- Create: `src/server/services/unitConverter.ts`
- Test: `tests/server/unitConverter.test.ts`

**Step 1: Write the failing test**

```typescript
import { describe, it, expect } from 'vitest';
import { calculateQuantityChange, normalizeUnit } from '../../src/server/services/unitConverter.js';

describe('Unit Converter & Quantity Arithmetic', () => {
  it('normalizes units correctly', () => {
    expect(normalizeUnit('g')).toBe('g');
    expect(normalizeUnit('grammi')).toBe('g');
    expect(normalizeUnit('kg')).toBe('kg');
    expect(normalizeUnit('chilogrammi')).toBe('kg');
    expect(normalizeUnit('ml')).toBe('ml');
    expect(normalizeUnit('l')).toBe('l');
    expect(normalizeUnit('litri')).toBe('l');
    expect(normalizeUnit('pz')).toBe('pcs');
  });

  it('subtracts same unit quantities accurately', () => {
    const result = calculateQuantityChange(500, 'g', -100, 'g');
    expect(result.newQuantity).toBe(400);
    expect(result.newUnit).toBe('g');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('subtracts grams from kilograms correctly', () => {
    const result = calculateQuantityChange(1, 'kg', -250, 'g');
    expect(result.newQuantity).toBe(0.75);
    expect(result.newUnit).toBe('kg');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('subtracts kilograms from grams correctly', () => {
    const result = calculateQuantityChange(800, 'g', -0.5, 'kg');
    expect(result.newQuantity).toBe(300);
    expect(result.newUnit).toBe('g');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('subtracts milliliters from liters correctly', () => {
    const result = calculateQuantityChange(1, 'l', -200, 'ml');
    expect(result.newQuantity).toBe(0.8);
    expect(result.newUnit).toBe('l');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('detects when quantity reaches zero or negative', () => {
    const zeroResult = calculateQuantityChange(100, 'g', -100, 'g');
    expect(zeroResult.newQuantity).toBe(0);
    expect(zeroResult.isZeroOrNegative).toBe(true);

    const negResult = calculateQuantityChange(100, 'g', -150, 'g');
    expect(negResult.newQuantity).toBe(0);
    expect(negResult.isZeroOrNegative).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/server/unitConverter.test.ts`  
Expected: FAIL ("Cannot find module ... unitConverter.js")

**Step 3: Write minimal implementation**

Create `src/server/services/unitConverter.ts`:
- Define unit aliases for mass (`g`, `kg`) and volume (`ml`, `l`).
- Implement `normalizeUnit(unit: string): string`.
- Implement `calculateQuantityChange(currentQty: number, currentUnit: string, deltaQty: number, deltaUnit?: string): { newQuantity: number; newUnit: string; isZeroOrNegative: boolean }`.

**Step 4: Run test to verify it passes**

Run: `npx vitest run tests/server/unitConverter.test.ts`  
Expected: PASS

**Step 5: Commit**

```bash
git add src/server/services/unitConverter.ts tests/server/unitConverter.test.ts
git commit -m "feat(service): add unit converter and quantity arithmetic engine"
```

---

### Task 2: Settings & API Provider Support (OpenAI & Gemini)

**Files:**
- Modify: `src/server/routes/settings.ts`
- Modify: `src/client/src/components/SettingsView.tsx`
- Modify: `src/client/src/types.ts`
- Test: `tests/server/api.test.ts`
- Test: `tests/client/SettingsView.test.tsx`

**Step 1: Write the failing tests**

Update `tests/server/api.test.ts` to test saving `openai_api_key` and `ai_provider`:
- Verify `ALLOWED_SETTING_KEYS` allows `openai_api_key` and `ai_provider`.
- Verify secret masking hides `openai_api_key`.

Update `tests/client/SettingsView.test.tsx` to assert:
- `OpenAI API Key` input field renders.
- `AI Provider` selector (`gemini` | `openai`) renders.

**Step 2: Run tests to verify failure**

Run: `npx vitest run tests/server/api.test.ts tests/client/SettingsView.test.tsx`  
Expected: FAIL

**Step 3: Implement settings changes**

- Update `ALLOWED_SETTING_KEYS` in `src/server/routes/settings.ts` to include `openai_api_key` and `ai_provider`.
- Update `SECRET_SETTING_KEYS` in `src/server/routes/settings.ts` to mask `openai_api_key`.
- Update `SettingsView.tsx` to display AI Provider selection and OpenAI API key input field.

**Step 4: Run tests to verify pass**

Run: `npx vitest run tests/server/api.test.ts tests/client/SettingsView.test.tsx`  
Expected: PASS

**Step 5: Commit**

```bash
git add src/server/routes/settings.ts src/client/src/components/SettingsView.tsx src/client/src/types.ts tests/server/api.test.ts tests/client/SettingsView.test.tsx
git commit -m "feat(settings): add openai api key and ai provider preferences"
```

---

### Task 3: Pantry AI Assistant Service (`pantryAiAssistant.ts`)

**Files:**
- Create: `src/server/services/pantryAiAssistant.ts`
- Test: `tests/server/pantryAiAssistant.test.ts`

**Step 1: Write the failing test**

```typescript
import { describe, it, expect, vi } from 'vitest';
import { processPantryAiInput } from '../../src/server/services/pantryAiAssistant.js';

describe('Pantry AI Assistant Service', () => {
  it('parses natural language text with Gemini into structured actions', async () => {
    // Mock inventory and API response
    // Verify action parsing: consume, quantity 100, unit g
  });

  it('handles voice audio buffers via Gemini multimodal input', async () => {
    // Mock audio buffer processing
  });

  it('handles voice audio via OpenAI Whisper + GPT-4o fallback', async () => {
    // Mock OpenAI Whisper transcription and chat completion
  });
});
```

**Step 2: Run test to verify failure**

Run: `npx vitest run tests/server/pantryAiAssistant.test.ts`  
Expected: FAIL

**Step 3: Implement minimal code**

Implement `src/server/services/pantryAiAssistant.ts`:
- Support multimodal Gemini: send audio buffer as inlineData (`mimeType: 'audio/ogg'`).
- Support OpenAI Whisper transcription (`https://api.openai.com/v1/audio/transcriptions`) + GPT-4o structured JSON completion.
- Formulate prompt containing current pantry items inventory snapshot.
- Export `processPantryAiInput(input: { text?: string; audioBuffer?: Buffer; mimeType?: string }): Promise<AiInventoryResponse>`.

**Step 4: Run test to verify pass**

Run: `npx vitest run tests/server/pantryAiAssistant.test.ts`  
Expected: PASS

**Step 5: Commit**

```bash
git add src/server/services/pantryAiAssistant.ts tests/server/pantryAiAssistant.test.ts
git commit -m "feat(ai): implement multimodal Gemini and OpenAI pantry AI assistant service"
```

---

### Task 4: Telegram Polling Voice Audio Downloader & Interactive Action Dispatcher

**Files:**
- Modify: `src/server/services/telegramPolling.ts`
- Modify: `src/server/services/telegramBot.ts`
- Test: `tests/server/telegramPolling.test.ts`

**Step 1: Write the failing test**

Update `tests/server/telegramPolling.test.ts`:
- Add test for `update.message.voice` downloading audio and triggering `processPantryAiInput`.
- Add test for natural language text commands decrementing pantry inventory items.
- Add test for product zero-quantity removal triggering inline keyboard `[🛒 Aggiungi alla Spesa]`.
- Add test for clicking `add_to_shopping_<item_name>` callback query adding the item to `shopping_list`.

**Step 2: Run test to verify failure**

Run: `npx vitest run tests/server/telegramPolling.test.ts`  
Expected: FAIL

**Step 3: Implement Telegram Voice & AI Dispatcher**

In `src/server/services/telegramPolling.ts`:
- Add `downloadTelegramFile(token: string, fileId: string): Promise<Buffer>`.
- In `handleTelegramUpdate`:
  - If `update.message?.voice`: download `.ogg` audio and call `processPantryAiInput({ audioBuffer, mimeType: 'audio/ogg' })`.
  - If `update.message?.text` and not a command (`/spesa`, `/scadenze`, `/dispensa`, `/aggiungi`, `/start`, `/help`): call `processPantryAiInput({ text })`.
  - Execute returned actions against SQLite database using `calculateQuantityChange`:
    - `consume`: decrement quantity; if zero/negative, delete item and send inline button `[🛒 Aggiungi alla Spesa]`.
    - `add`: increment quantity or create item in specified location.
    - `update`: update location or expiry date.
    - `delete`: remove item.
  - In `update.callback_query`: handle `add_to_shopping_<name>` to create shopping list item and answer callback query.

**Step 4: Run test to verify pass**

Run: `npx vitest run tests/server/telegramPolling.test.ts`  
Expected: PASS

**Step 5: Commit**

```bash
git add src/server/services/telegramPolling.ts src/server/services/telegramBot.ts tests/server/telegramPolling.test.ts
git commit -m "feat(telegram): integrate voice notes, natural language inventory actions, and restock buttons"
```

---

### Task 5: Full Verification, Documentation & Task Tracker Update

**Files:**
- Modify: `docs/plans/task.md`
- Modify: `README.md`

**Step 1: Run comprehensive verification**

Run: `npm test`  
Expected: All test files pass.

Run: `npm run build`  
Expected: Clean compilation of server and client.

**Step 2: Update documentation & task tracker**

- Add Task 37 to `docs/plans/task.md` and mark as `Done`.
- Update `README.md` with Telegram Voice and AI Assistant instructions.

**Step 3: Commit and push**

```bash
git add docs/plans/task.md README.md
git commit -m "docs: document Telegram voice and AI pantry assistant features"
git push origin main
```
