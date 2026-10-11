# Design Document: Simplify Product Names and Receipt AI Prompt

**Date:** 2026-10-11  
**Status:** Approved  
**Project:** PantryApp (Pantry Hub)

---

## 1. Context & Motivation

PantryApp tracks grocery and pantry items. Currently, scanned receipts or imported products often contain full commercial descriptions including brands, packaging sizes, weights, and marketing buzzwords (e.g. *"Barilla Rigatoni 500g"*, *"Colgate triple action xtra white toothpaste"*, *"McCain french fries 1.5kg"*).

On mobile viewports and in the UI (Item Cards, Shopping List, Inventory lists), cluttered names degrade usability and legibility. The user desires concise, minimal product names (e.g. *"Rigatoni"*, *"Toothpaste Children"*, *"French Fries"*, *"Passata di Pomodoro"*) without brands, weights, or marketing clutter, while preserving quantities/units in their dedicated fields.

Furthermore, this simplicity must be maintained for all future receipts scanned via Gemini.

---

## 2. Goals & Non-Goals

### Goals
- **Strictly simplify product names in receipt OCR:** Instruct Gemini in `receiptScanner.ts` to omit brand names, pack sizes, weights/volumes, and promotional adjectives from product names.
- **Align image recognition and AI assistant:** Ensure `imageRecognizer.ts` and `pantryAiAssistant.ts` apply the same naming principles.
- **Pantry backup and safe migration:** Provide a CLI tool (`scripts/simplify-pantry.ts`) that takes an exported pantry backup (`.json`), creates an immutable backup copy, uses Gemini to normalize all existing item names, and outputs an updated JSON ready for instant re-import via the web UI.
- **Language preservation:** Preserve the product/receipt's original language (Italian for Italian products, English for UK/English products) formatted in Title Case.

### Non-Goals
- Do not alter existing schema fields (`quantity`, `unit`, `expiry_date`, `category`, `notes`).
- Do not strip essential qualifiers that define product type (e.g., *"Toothpaste Children"* vs adult toothpaste, *"Latte Parzialmente Scremato"* vs *"Latte Intero"*, *"French Fries"*).
- Do not make breaking API changes to the backup/restore JSON structure.

---

## 3. Product Name Normalization Rules

Gemini prompts (both for receipts and for the migration script) enforce these rules:

1. **No Brand Names:** Commercial brands (e.g., Barilla, Colgate, McCain, De Cecco, Mutti, Heinz, Lurpak, Muller) are stripped from `name`.
2. **No Weights, Volumes, or Pack Sizes:** Strings like `500g`, `1kg`, `1.5L`, `700g`, `6x330ml` are excluded from `name`. The physical measurement is stored exclusively in `quantity` and `unit`.
3. **No Promotional or Marketing Slang:** Words like *"extra crisp"*, *"triple action"*, *"xtra white"*, *"gusto classico"*, *"super crunch"*, *"original recipe"* are removed.
4. **Essential Product Qualifiers Preserved:** Functional descriptors defining the type of product are retained (e.g. *"Rigatoni"*, *"French Fries"*, *"Toothpaste Children"*, *"Passata di Pomodoro"*, *"Cheddar Cheese"*, *"Balsamic Vinegar"*).
5. **Language & Casing:** Preserves the natural language of the source product in clean **Title Case**.

### Examples:
- `"BARILLA RIGATONI 500G"` $\rightarrow$ `"Rigatoni"`
- `"COLGATE TRIPLE ACTION XTRA WHITE TOOTHPASTE"` $\rightarrow$ `"Toothpaste"`
- `"COLGATE CHILDREN STRAWBERRY TOOTHPASTE 50ML"` $\rightarrow$ `"Toothpaste Children"`
- `"MCCAIN FRENCH FRIES 1.5KG"` $\rightarrow$ `"French Fries"`
- `"MUTTI PASSATA DI POMODORO 700G"` $\rightarrow$ `"Passata di Pomodoro"`
- `"LURPAK SLIGHTLY SALTED BUTTER 250G"` $\rightarrow$ `"Butter"`
- `"SAN BENEDETTO ACQUA NATURALE 1.5L"` $\rightarrow$ `"Acqua Naturale"`
- `"HEINZ BAKED BEANS 415G"` $\rightarrow$ `"Baked Beans"`

---

## 4. Architecture & Implementation

### 4.1 Receipt Scanner Prompt (`src/server/services/receiptScanner.ts`)
Update the prompt template passed to Gemini in `scanReceiptImage`:
- Redefine Rule 2 & 3: explicitly enforce simplified names without brands, units, weights, or marketing terms.
- Provide clear positive and negative few-shot examples directly in the system prompt.
- Retain proper extraction of `quantity` and `unit`.

### 4.2 Single Image Recognizer (`src/server/services/imageRecognizer.ts`)
Update prompt in `identifyProductImage` so single photo captures also return concise common names for `name`.

### 4.3 AI Assistant (`src/server/services/pantryAiAssistant.ts`)
Update `buildSystemPrompt` to instruct the assistant to record simple canonical product names for `add` actions.

### 4.4 Migration & Backup Tool (`scripts/simplify-pantry.ts`)
A dedicated TypeScript script executable via `npm run simplify-pantry`:
1. Reads input backup JSON file (e.g. `pantry-backup-2026-10-11.json`).
2. Generates an immutable backup file: `pantry-backup-<timestamp>-pre-simplification.json`.
3. Batches existing item names to Gemini using the configured Gemini API key (from environment `GEMINI_API_KEY` or `pantry.db` settings).
4. Updates `items[].name` in memory.
5. Emits `pantry-backup-<timestamp>-simplified.json`.
6. Prints a concise diff/table of renamed products (`Original` $\rightarrow$ `Simplified`).

---

## 5. Testing & Verification Plan

1. **Unit Tests for Services:**
   - Test `receiptScanner` prompt parsing with sample receipt inputs.
   - Test `imageRecognizer` prompt format and expected output structure.
2. **Migration Tool Tests:**
   - Unit test simulating JSON backup input, verifying creation of backup copy, correctly updating item names, and outputting valid JSON conforming to `BackupData`.
3. **Build & Regression Verification:**
   - Execute full Vitest suite (`npm run test`).
   - Execute production build (`npm run build`).
