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
                    name: 'Latte Parzialmente Scremato 1L',
                    quantity: 2,
                    unit: 'l',
                    category: 'Dairy & Eggs',
                    location: 'Frigo'
                  },
                  {
                    name: 'Pasta De Cecco Penne Rigate 500g',
                    quantity: 3,
                    unit: 'packs',
                    category: 'Pantry Staples',
                    location: 'Dispensa'
                  },
                  {
                    name: 'Gelato Cucciolone 6pz',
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
      name: 'Latte Parzialmente Scremato 1L',
      quantity: 2,
      unit: 'l',
      category: 'Dairy & Eggs',
      location: 'Frigo'
    });

    expect(result.items[1].name).toBe('Pasta De Cecco Penne Rigate 500g');
    expect(result.items[1].location).toBe('Dispensa');

    expect(result.items[2].name).toBe('Gelato Cucciolone 6pz');
    expect(result.items[2].location).toBe('Freezer');
  });
});
