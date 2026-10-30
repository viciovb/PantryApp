import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { setSetting } from '../../src/server/db/settings.js';
import { scanReceiptImage } from '../../src/server/services/receiptScanner.js';

vi.mock('@google/generative-ai', () => {
  return {
    GoogleGenerativeAI: vi.fn().mockImplementation(() => {
      return {
        getGenerativeModel: vi.fn().mockReturnValue({
          generateContent: vi.fn().mockResolvedValue({
            response: {
              text: () => JSON.stringify({
                store: 'Esselunga',
                date: '2026-09-07',
                items: [
                  {
                    name: 'Latte Parzialmente Scremato',
                    quantity: 2,
                    unit: 'l',
                    category: 'Dairy & Eggs',
                    location: 'Frigo'
                  },
                  {
                    name: 'Penne Rigate',
                    quantity: 3,
                    unit: 'packs',
                    category: 'Pantry Staples',
                    location: 'Dispensa'
                  },
                  {
                    name: 'Gelato',
                    quantity: 1,
                    unit: 'boxes',
                    category: 'Frozen',
                    location: 'Freezer'
                  }
                ]
              })
            }
          })
        })
      };
    })
  };
});

describe('scanReceiptImage service', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
    vi.clearAllMocks();
  });

  it('throws an error if Gemini API key is not configured', async () => {
    await expect(scanReceiptImage('data:image/jpeg;base64,dGVzdA=='))
      .rejects.toThrow(/Gemini API key is not configured/i);
  });

  it('parses multi-item receipt and extracts clean items', async () => {
    setSetting('gemini_api_key', 'mock-key-123');

    const result = await scanReceiptImage('data:image/jpeg;base64,dGVzdA==');

    expect(result.store).toBe('Esselunga');
    expect(result.date).toBe('2026-09-07');
    expect(result.items).toHaveLength(3);

    expect(result.items[0]).toEqual({
      name: 'Latte Parzialmente Scremato',
      quantity: 2,
      unit: 'l',
      category: 'Dairy & Eggs',
      location: 'Frigo'
    });

    expect(result.items[1].name).toBe('Penne Rigate');
    expect(result.items[1].location).toBe('Dispensa');

    expect(result.items[2].name).toBe('Gelato');
    expect(result.items[2].location).toBe('Freezer');
  });

  it('includes strict simplification rules in the prompt to Gemini', async () => {
    setSetting('gemini_api_key', 'mock-key-123');
    const { RECEIPT_PARSER_PROMPT, sanitizeProductName } = await import('../../src/server/services/receiptScanner.js');

    expect(RECEIPT_PARSER_PROMPT).toContain('STRIP all brand names');
    expect(RECEIPT_PARSER_PROMPT).toContain('STRIP all weights, volumes, packaging sizes');
    expect(RECEIPT_PARSER_PROMPT).toContain('Rigatoni');
    expect(RECEIPT_PARSER_PROMPT).toContain('French Fries');
    expect(RECEIPT_PARSER_PROMPT).toContain('screenshot');

    expect(sanitizeProductName("Morrisons The Greengrocer's On Market Street Strawberries 400g")).toBe('Strawberries');
    expect(sanitizeProductName('Morrisons Savers Green Beans 220g')).toBe('Green Beans');
    expect(sanitizeProductName('Andrex Complete Clean Toilet Tissue')).toBe('Toilet Tissue');
    expect(sanitizeProductName('Philadelphia Original Soft Cream Cheese')).toBe('Cream Cheese');
    expect(sanitizeProductName('Barilla Pasta Linguine 500g')).toBe('Linguine');
  });
});
