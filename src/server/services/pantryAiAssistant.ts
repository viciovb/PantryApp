import { getSetting } from '../db/settings.js';
import { getItems } from '../db/items.js';
import { generateContentWithFallback } from './geminiClient.js';

export interface ProcessAiInputParams {
  text?: string;
  audioBuffer?: Buffer;
  mimeType?: string;
  overrideProvider?: 'gemini' | 'openai';
}

export interface AiInventoryAction {
  action: 'consume' | 'add' | 'update' | 'delete' | 'query' | 'shopping';
  item_name: string;
  matched_item_id?: number | null;
  quantity?: number | null;
  unit?: string | null;
  location?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
  query_response?: string | null;
}

export interface AiInventoryResponse {
  actions: AiInventoryAction[];
  reply_text: string;
}

function cleanAndParseJson(raw: string): AiInventoryResponse {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  const parsed = JSON.parse(cleaned);
  return {
    actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    reply_text: parsed.reply_text || 'Comando elaborato con successo.'
  };
}

export function buildSystemPrompt(): string {
  const allItems = getItems();
  const inventorySnapshot = allItems.length === 0
    ? '(La dispensa è attualmente vuota)'
    : allItems.map(i =>
        `- ID:${i.id} | ${i.name} | Quantità: ${i.quantity} ${i.unit} | Posizione: ${i.location || 'Dispensa'} | Scadenza: ${i.expiry_date || 'Nessuna'}`
      ).join('\n');

  return `Sei l'assistente vocale e testuale di Pantry Hub, un'applicazione smart per la gestione della cucina e della dispensa domestica.
Il tuo compito è comprendere le richieste dell'utente (in italiano o inglese) arrivate via messaggio vocale o testo naturale, ed estrarre le corrispondenti azioni sulla dispensa o sulla lista della spesa.

INVENTARIO ATTUALE DEI PRODOTTI:
${inventorySnapshot}

DATA ODIERNA DI RIFERIMENTO: ${new Date().toISOString().split('T')[0]}

REGOLE PER LE AZIONI:
- "consume": l'utente ha consumato, usato, tolto o finito un prodotto (es. "ho usato 100g di farina", "abbiamo finito il latte", "togli 2 uova").
  - matched_item_id: ID del prodotto più attinente dall'inventario attuale. Se esistono prodotti simili, seleziona quello con la scadenza più ravvicinata.
  - item_name: nome del prodotto.
  - quantity: numero positivo che indica quanto è stato consumato (es. 100).
  - unit: unità di misura (es. 'g', 'kg', 'ml', 'l', 'pcs').
- "add": l'utente ha acquistato o inserito un nuovo prodotto o scorta (es. "ho comprato 3 mozzarelle in frigo scadenza 25 settembre", "aggiungi 1kg di riso").
  - item_name: nome del prodotto semplice e sintetico in Title Case, SENZA marca o grammatura (es. "Mozzarella", "Riso", "Rigatoni", "French Fries", "Dentifricio").
  - quantity: numero positivo (default 1 se non specificato).
  - unit: unità ('pcs', 'g', 'kg', 'ml', 'l', ecc.).
  - location: una tra 'Frigo', 'Freezer', 'Dispensa', 'Cantina'.
  - expiry_date: data in formato ISO 'YYYY-MM-DD' se menzionata, altrimenti null.
- "update": l'utente vuole spostare o aggiornare un prodotto (es. "sposta il latte in freezer", "cambia la data del parmigiano a dopodomani").
- "delete": l'utente vuole eliminare esplicitamente un prodotto (es. "cancella il succo di frutta").
- "shopping": l'utente chiede di inserire un prodotto nella lista della spesa (es. "metti il pane nella lista della spesa"). item_name deve essere semplice e sintetico in Title Case, SENZA marca o grammatura.
- "query": l'utente chiede cosa c'è in dispensa o fa domande (es. "abbiamo uova?", "cosa c'è in frigo?").
  - query_response: risposta chiara, cortese e sintetica alla domanda.

DEVI RISPONDERE ESCLUSIVAMENTE CON UN OGGETTO JSON RIGOROSO SENZA ALCUN COMMENTO PRE O POST:
{
  "actions": [
    {
      "action": "consume" | "add" | "update" | "delete" | "shopping" | "query",
      "item_name": "string",
      "matched_item_id": 1,
      "quantity": 100,
      "unit": "g",
      "location": "Frigo",
      "expiry_date": null,
      "query_response": null
    }
  ],
  "reply_text": "Spiegazione sintetica in italiano di ciò che è stato fatto o risposta alla domanda."
}`;
}

export async function processPantryAiInput(params: ProcessAiInputParams): Promise<AiInventoryResponse> {
  const provider = params.overrideProvider || (getSetting('ai_provider') as 'gemini' | 'openai') || 'gemini';
  const geminiKey = getSetting('gemini_api_key') || process.env.GEMINI_API_KEY || '';
  const openAiKey = getSetting('openai_api_key') || process.env.OPENAI_API_KEY || '';

  const systemPrompt = buildSystemPrompt();

  // 1. Google Gemini (Multimodal Direct)
  if (provider === 'gemini') {
    if (!geminiKey) {
      throw new Error('Google Gemini API key not configured. Please add your key in Settings.');
    }

    let contents: any[];
    if (params.audioBuffer) {
      const audioPart = {
        inlineData: {
          data: params.audioBuffer.toString('base64'),
          mimeType: params.mimeType || 'audio/ogg'
        }
      };
      contents = [
        systemPrompt,
        audioPart,
        'Ascolta questo messaggio vocale ed estrai le azioni da compiere sulla dispensa secondo lo schema JSON indicato.'
      ];
    } else if (params.text) {
      contents = [
        systemPrompt,
        `Richiesta dell'utente: "${params.text}"\nEstrai le azioni secondo lo schema JSON indicato.`
      ];
    } else {
      throw new Error('No text or audio provided for AI processing.');
    }

    const rawResponse = await generateContentWithFallback(geminiKey, contents);
    return cleanAndParseJson(rawResponse);
  }

  // 2. OpenAI (Whisper + GPT-4o)
  if (provider === 'openai') {
    if (!openAiKey) {
      throw new Error('OpenAI API key not configured. Please add your key in Settings.');
    }

    let userText = params.text || '';

    // Step 2A: If audio buffer provided, transcribe via Whisper first
    if (params.audioBuffer) {
      const formData = new FormData();
      const audioBlob = new Blob([params.audioBuffer], { type: params.mimeType || 'audio/ogg' });
      formData.append('file', audioBlob, 'audio.ogg');
      formData.append('model', 'whisper-1');
      formData.append('language', 'it');

      const whisperRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`
        },
        body: formData
      });

      if (!whisperRes.ok) {
        const errText = await whisperRes.text().catch(() => '');
        throw new Error(`OpenAI Whisper transcription failed (${whisperRes.status}): ${errText}`);
      }

      const whisperData = await whisperRes.json() as { text?: string };
      userText = whisperData.text || '';
      if (!userText.trim()) {
        throw new Error('No speech detected in audio file.');
      }
    }

    // Step 2B: Structured chat completion with GPT-4o
    const chatRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Richiesta dell'utente: "${userText}"` }
        ]
      })
    });

    if (!chatRes.ok) {
      const errText = await chatRes.text().catch(() => '');
      throw new Error(`OpenAI Chat completion failed (${chatRes.status}): ${errText}`);
    }

    const chatData = await chatRes.json() as any;
    const rawContent = chatData.choices?.[0]?.message?.content || '{}';
    return cleanAndParseJson(rawContent);
  }

  throw new Error(`Unsupported AI provider: ${provider}`);
}
