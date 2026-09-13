# Design Document: Telegram Voice & Natural Language AI Pantry Assistant

**Date:** 2026-09-13  
**Status:** Approved  
**Author:** Pair Programming (User & Antigravity)  

---

## 1. Overview & Objectives

Enable seamless, natural language management of the pantry inventory via Telegram through text messages and voice notes. Users can add products, remove products, partially consume items with unit conversions (e.g. subtracting 100g from a 500g package), adjust locations or expiration dates, and query their stock hands-free while cooking.

The system supports dual AI engines:
- **Google Gemini (Default & Recommended):** Multimodal end-to-end processing. Voice notes (`.ogg` audio) are streamed directly to Gemini 2.0 / 1.5 Flash, generating structured action commands in a single pass with minimal latency.
- **OpenAI:** Two-stage pipeline using Whisper (`/v1/audio/transcriptions`) for speech-to-text followed by GPT-4o / GPT-4o-mini for structured action schema generation.

When items reach zero quantity, they are cleanly removed from the pantry inventory and the bot provides an interactive Telegram inline button to instantly add them to the Shopping List.

---

## 2. Architecture & Data Flow

```
+-----------------------------------------------------------------------------------+
|                              Telegram Client                                      |
|                  (Voice Note .ogg / Natural Language Text)                        |
+------------------------------------------+----------------------------------------+
                                           |
                                           v
                       +---------------------------------------+
                       |      Telegram Polling Engine          |
                       |    (src/server/services/              |
                       |       telegramPolling.ts)             |
                       +-------------------+-------------------+
                                           |
                                           v
                       +---------------------------------------+
                       |      Chat ID Authentication Gate      |
                       +-------------------+-------------------+
                                           |
                                           v
                       +---------------------------------------+
                       |      Pantry AI Assistant Service      |
                       |    (src/server/services/              |
                       |       pantryAiAssistant.ts)           |
                       +-------------------+-------------------+
                                           |
                        +------------------+------------------+
                        |                                     |
                        v                                     v
           +-------------------------+           +-------------------------+
           |   Gemini Engine         |           |   OpenAI Engine         |
           |   - Text -> Flash       |           |   - Audio -> Whisper    |
           |   - Audio -> Flash (MM) |           |   - Text -> GPT-4o      |
           +------------+------------+           +------------+------------+
                        |                                     |
                        +------------------+------------------+
                                           |
                                           v
                       +---------------------------------------+
                       |      Action Dispatcher & Unit         |
                       |          Conversion Engine            |
                       +-------------------+-------------------+
                                           |
                       +-------------------+-------------------+
                       |                                       |
                       v                                       v
         +---------------------------+           +---------------------------+
         |    SQLite Database Layer  |           |   Telegram Interactive    |
         |    - items (CRUD/qty)     |           |        Reply & FAB        |
         |    - waste_logs           |           |   - Confirmation text     |
         |    - shopping_list        |           |   - [Add to Shopping List]|
         +---------------------------+           +---------------------------+
```

---

## 3. Detailed Component Specifications

### 3.1 Settings & AI Configuration
The database settings table will support:
- `gemini_api_key`: Google Gemini API key (existing).
- `openai_api_key`: OpenAI API key for Whisper and GPT-4o (new).
- `ai_provider`: Selected AI provider (`'gemini'` | `'openai'`, default `'gemini'`).

Both keys are protected with administrative role check, and secrets are masked in the UI.

### 3.2 Telegram Voice Handler
1. Detects `update.message.voice` in incoming Telegram updates.
2. Calls Telegram Bot API `getFile` using `voice.file_id`.
3. Downloads the audio stream (`audio/ogg`) into an in-memory buffer.
4. Forwards the buffer and mime type to `pantryAiAssistant.ts`.
5. Temporary buffers are discarded immediately after processing to preserve privacy.

### 3.3 AI Action Schema
The AI prompt is provided with the user's current inventory snapshot (IDs, names, quantities, units, locations, expiration dates) and instructions to return a strict JSON payload:

```typescript
export interface AiInventoryAction {
  action: 'consume' | 'add' | 'update' | 'delete' | 'query' | 'shopping';
  item_name: string;
  matched_item_id?: number;
  quantity?: number;
  unit?: string;
  location?: string;
  expiry_date?: string | null;
  notes?: string;
}

export interface AiInventoryResponse {
  actions: AiInventoryAction[];
  reply_text: string;
}
```

### 3.4 Unit Conversion & Mathematical Decrement Engine
When an action is `'consume'` or `'add'`:
1. Find the target item in the pantry.
2. If units match (e.g. `g` and `g`, or `pcs` and `pcs`):
   $$\text{new\_quantity} = \text{current\_quantity} \pm \text{action\_quantity}$$
3. If units differ but are compatible:
   - **Mass:**
     - $1\text{ kg} = 1000\text{ g}$
     - If item is in `kg` and consumed in `g`: $\text{delta} = \frac{\text{action\_quantity}}{1000}$
     - If item is in `g` and consumed in `kg`: $\text{delta} = \text{action\_quantity} \times 1000$
   - **Volume:**
     - $1\text{ l} = 1000\text{ ml}$
     - If item is in `l` and consumed in `ml`: $\text{delta} = \frac{\text{action\_quantity}}{1000}$
     - If item is in `ml` and consumed in `l`: $\text{delta} = \text{action\_quantity} \times 1000$
4. **Zero or Negative Quantity Handling:**
   - If $\text{new\_quantity} \le 0$:
     - Item is deleted from `items` table via `deleteItem(item.id)`.
     - A Telegram inline keyboard button is attached:
       ```json
       [[{ "text": "🛒 Aggiungi <Nome> alla Spesa", "callback_data": "add_to_shopping_<id_or_name>" }]]
       ```
     - Tapping the button immediately adds the item to the shopping list with quantity 1 and notifies the user.
5. **Partial Quantity Handling:**
   - If $\text{new\_quantity} > 0$:
     - Item is updated via `updateItem(item.id, { quantity: new_quantity })`.
     - If $\text{new\_quantity} \le \text{low\_stock\_threshold}$, an alert note is included in the reply.

---

## 4. Error Handling & Edge Cases

| Scenario | Handling Strategy |
|---|---|
| Unconfigured / Invalid API Key | Telegram bot replies with friendly guidance to enter the key in Settings. |
| Inaudible or Empty Voice Note | Bot responds asking the user to repeat or send text. |
| Item Not Found | Bot explains the product is not in the pantry and offers to add it to the shopping list. |
| Ambiguous Item Names | Match item with earliest expiration date or in primary location (Frigo > Dispensa). |
| Quota / Rate Limit Exceeded | Catch API error gracefully and inform user without crashing the polling loop. |
| Unauthorized Sender | Non-matching chat IDs are rejected immediately. |

---

## 5. Verification & Testing Strategy

1. **Unit Tests:**
   - Unit conversion module: test conversions across `g`/`kg`, `ml`/`l`, and discrete count units.
   - Zero quantity triggers and clamping.
2. **AI Mock Tests:**
   - Mock Gemini audio and text responses.
   - Mock OpenAI Whisper transcription + GPT-4o output.
3. **Integration Tests:**
   - Simulate Telegram text and voice updates with mock API endpoints.
   - Verify DB item mutation, waste logging, and shopping list inline button callbacks.
4. **Build & Lint Verification:**
   - Verify full TypeScript compilation and existing 44 test suites pass cleanly without regressions.
