# Simplify Product Names and Receipt AI Prompt Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Simplify product names across PantryApp by removing brands, packaging sizes, weights, and marketing buzzwords from receipt scans, image recognitions, voice/text notes, and provide an automated CLI backup/migration script for existing pantry data.

**Architecture:** 
1. Update prompt engineering in `receiptScanner.ts`, `imageRecognizer.ts`, and `pantryAiAssistant.ts` with strict stripping rules, Title Case formatting, and few-shot examples.
2. Implement `scripts/simplify-pantry.ts` to read an exported pantry backup, create an immutable backup file, batch-simplify existing item names using Gemini API, and output a validated JSON backup ready for instant UI restore.
3. Test receipt extraction, prompt handling, and migration script with Vitest; verify build with `npm run build`.

**Tech Stack:** Node.js 22, TypeScript, Express, Google Generative AI (Gemini), Vitest.

---

### Task 1: Update Gemini Prompt in Receipt Scanner

**Files:**
- Modify: `src/server/services/receiptScanner.ts:66-102`
- Test: `tests/server/receiptScanner.test.ts`

**Step 1: Write/Update the test**
In `tests/server/receiptScanner.test.ts`, verify that `scanReceiptImage` sends the updated prompt containing brand removal and size omission instructions.

**Step 2: Run test to verify it fails**
Run: `npm run test tests/server/receiptScanner.test.ts`
Expected: FAIL if prompt doesn't match new requirements.

**Step 3: Update `receiptScanner.ts` implementation**
Update prompt in `scanReceiptImage` to strictly omit brands, packaging sizes, and promotional adjectives, specifying few-shot examples (e.g., Barilla Rigatoni 500g -> Rigatoni, McCain French Fries -> French Fries).

**Step 4: Run test to verify it passes**
Run: `npm run test tests/server/receiptScanner.test.ts`
Expected: PASS

**Step 5: Commit**
```bash
git add src/server/services/receiptScanner.ts tests/server/receiptScanner.test.ts
git commit -m "feat(receipt): simplify product names in receipt scanner prompt"
```

---

### Task 2: Align Image Recognizer & AI Assistant Prompts

**Files:**
- Modify: `src/server/services/imageRecognizer.ts:33-53`
- Modify: `src/server/services/pantryAiAssistant.ts:66-72`
- Test: `tests/server/imageRecognizer.test.ts`
- Test: `tests/server/pantryAiAssistant.test.ts`

**Step 1: Write/Update tests**
Update unit tests to assert that `imageRecognizer` and `pantryAiAssistant` instruct Gemini to return simplified product names.

**Step 2: Run tests to verify failure**
Run: `npm run test tests/server/imageRecognizer.test.ts tests/server/pantryAiAssistant.test.ts`

**Step 3: Update `imageRecognizer.ts` and `pantryAiAssistant.ts`**
Apply the simplified product name instructions (no brands, no weights/sizes, concise canonical names).

**Step 4: Run tests to verify pass**
Run: `npm run test tests/server/imageRecognizer.test.ts tests/server/pantryAiAssistant.test.ts`
Expected: PASS

**Step 5: Commit**
```bash
git add src/server/services/imageRecognizer.ts src/server/services/pantryAiAssistant.ts tests/server/imageRecognizer.test.ts tests/server/pantryAiAssistant.test.ts
git commit -m "feat(ai): align image recognizer and pantry assistant to simplified product names"
```

---

### Task 3: Implement Migration and Backup CLI Script

**Files:**
- Create: `scripts/simplify-pantry.ts`
- Modify: `package.json:6-16`
- Test: `tests/server/simplifyPantryScript.test.ts`

**Step 1: Write unit test for the simplification script logic**
Test that given a backup data object containing items like `Barilla Rigatoni`, `Colgate triple action xtra white toothpaste`, and `McCain french fries`, the helper produces a backup copy and correctly simplified item names.

**Step 2: Run test to verify it fails**
Run: `npm run test tests/server/simplifyPantryScript.test.ts`
Expected: FAIL (module not found)

**Step 3: Implement `scripts/simplify-pantry.ts` and export helper**
- Export `simplifyPantryItems(items, apiKey)` helper and CLI execution entry point.
- Add `"simplify-pantry": "tsx scripts/simplify-pantry.ts"` to `package.json`.
- The script:
  1. Checks input JSON path (default `pantry-backup.json`).
  2. Saves `pantry-backup-<timestamp>-pre-simplification.json`.
  3. Simplifies item names via Gemini in batches.
  4. Saves `pantry-backup-<timestamp>-simplified.json`.
  5. Displays summary diff table in console.

**Step 4: Run test to verify it passes**
Run: `npm run test tests/server/simplifyPantryScript.test.ts`
Expected: PASS

**Step 5: Commit**
```bash
git add scripts/simplify-pantry.ts package.json tests/server/simplifyPantryScript.test.ts
git commit -m "feat(migration): add pantry backup and product name simplification CLI script"
```

---

### Task 4: Full Verification & Completion

**Step 1: Run full test suite**
Run: `npm run test`
Expected: 100% tests passing across all test files.

**Step 2: Run production build**
Run: `npm run build`
Expected: Clean client & server build without errors.

**Step 3: Update `docs/plans/task.md`**
Mark Task 45 as Done.

**Step 4: Commit**
```bash
git add docs/plans/task.md
git commit -m "docs: complete Task 45 product name simplification"
```
