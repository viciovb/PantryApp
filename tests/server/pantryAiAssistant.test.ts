import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processPantryAiInput } from '../../src/server/services/pantryAiAssistant.js';
import * as geminiClient from '../../src/server/services/geminiClient.js';
import * as dbSettings from '../../src/server/db/settings.js';
import * as dbItems from '../../src/server/db/items.js';

describe('Pantry AI Assistant Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(dbItems, 'getItems').mockReturnValue([
      {
        id: 1,
        barcode: null,
        name: 'Pasta Barilla',
        brand: 'Barilla',
        category: 'Pasta',
        location: 'Dispensa',
        image_url: null,
        quantity: 500,
        unit: 'g',
        expiry_date: '2027-01-01',
        low_stock_threshold: 100,
        notes: null,
        created_at: '2026-09-01',
        updated_at: '2026-09-01'
      },
      {
        id: 2,
        barcode: null,
        name: 'Latte Intero',
        brand: 'Parmalat',
        category: 'Dairy',
        location: 'Frigo',
        image_url: null,
        quantity: 1,
        unit: 'l',
        expiry_date: '2026-09-20',
        low_stock_threshold: 1,
        notes: null,
        created_at: '2026-09-01',
        updated_at: '2026-09-01'
      }
    ]);
  });

  it('processes text with Gemini and parses consumption action', async () => {
    vi.spyOn(dbSettings, 'getSetting').mockImplementation((key: string) => {
      if (key === 'ai_provider') return 'gemini';
      if (key === 'gemini_api_key') return 'test-gemini-key';
      return '';
    });

    const mockAiResponse = JSON.stringify({
      actions: [
        {
          action: 'consume',
          item_name: 'Pasta Barilla',
          matched_item_id: 1,
          quantity: 100,
          unit: 'g'
        }
      ],
      reply_text: 'Ho scalato 100g di Pasta Barilla.'
    });

    vi.spyOn(geminiClient, 'generateContentWithFallback').mockResolvedValue(mockAiResponse);

    const result = await processPantryAiInput({ text: 'Ho usato 100g di pasta per cucinare' });

    expect(result.actions.length).toBe(1);
    expect(result.actions[0].action).toBe('consume');
    expect(result.actions[0].matched_item_id).toBe(1);
    expect(result.actions[0].quantity).toBe(100);
    expect(result.actions[0].unit).toBe('g');
    expect(result.reply_text).toContain('100g');
  });

  it('processes voice audio buffer with Gemini multimodal API', async () => {
    vi.spyOn(dbSettings, 'getSetting').mockImplementation((key: string) => {
      if (key === 'ai_provider') return 'gemini';
      if (key === 'gemini_api_key') return 'test-gemini-key';
      return '';
    });

    const mockAiResponse = JSON.stringify({
      actions: [
        {
          action: 'add',
          item_name: 'Mozzarella',
          quantity: 3,
          unit: 'pcs',
          location: 'Frigo',
          expiry_date: '2026-09-25'
        }
      ],
      reply_text: 'Aggiunte 3 mozzarelle in frigo.'
    });

    const generateSpy = vi.spyOn(geminiClient, 'generateContentWithFallback').mockResolvedValue(mockAiResponse);

    const fakeAudioBuffer = Buffer.from('OggS-fake-audio-bytes');
    const result = await processPantryAiInput({ audioBuffer: fakeAudioBuffer, mimeType: 'audio/ogg' });

    expect(generateSpy).toHaveBeenCalledTimes(1);
    expect(result.actions.length).toBe(1);
    expect(result.actions[0].action).toBe('add');
    expect(result.actions[0].item_name).toBe('Mozzarella');
    expect(result.actions[0].location).toBe('Frigo');
  });

  it('handles OpenAI Whisper transcription and chat completion', async () => {
    vi.spyOn(dbSettings, 'getSetting').mockImplementation((key: string) => {
      if (key === 'ai_provider') return 'openai';
      if (key === 'openai_api_key') return 'test-openai-key';
      return '';
    });

    const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(async (url: any) => {
      const urlStr = String(url);
      if (urlStr.includes('/audio/transcriptions')) {
        return {
          ok: true,
          json: async () => ({ text: 'Ho usato 200ml di latte' })
        } as any;
      }
      if (urlStr.includes('/chat/completions')) {
        return {
          ok: true,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    actions: [
                      {
                        action: 'consume',
                        item_name: 'Latte Intero',
                        matched_item_id: 2,
                        quantity: 200,
                        unit: 'ml'
                      }
                    ],
                    reply_text: 'Ho scalato 200ml di Latte Intero.'
                  })
                }
              }
            ]
          })
        } as any;
      }
      return { ok: false, status: 404 } as any;
    });

    const fakeAudioBuffer = Buffer.from('fake-audio');
    const result = await processPantryAiInput({ audioBuffer: fakeAudioBuffer, mimeType: 'audio/ogg' });

    expect(fetchSpy).toHaveBeenCalled();
    expect(result.actions.length).toBe(1);
    expect(result.actions[0].action).toBe('consume');
    expect(result.actions[0].matched_item_id).toBe(2);
    expect(result.actions[0].quantity).toBe(200);
  });

  it('throws friendly error when required API key is missing', async () => {
    vi.spyOn(dbSettings, 'getSetting').mockReturnValue('');

    await expect(processPantryAiInput({ text: 'Ho usato il sale' })).rejects.toThrow(
      /API key not configured/i
    );
  });

  it('instructs assistant to extract simplified item names without brand or packaging size', async () => {
    const { buildSystemPrompt } = await import('../../src/server/services/pantryAiAssistant.js');
    const prompt = buildSystemPrompt();

    expect(prompt).toContain('semplice e sintetico');
    expect(prompt).toContain('SENZA marca o grammatura');
  });
});
