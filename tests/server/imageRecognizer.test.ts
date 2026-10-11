import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { setSetting } from '../../src/server/db/settings.js';

vi.mock('@google/generative-ai', () => {
  return {
    GoogleGenerativeAI: vi.fn().mockImplementation(() => {
      return {
        getGenerativeModel: vi.fn().mockReturnValue({
          generateContent: vi.fn().mockResolvedValue({
            response: {
              text: () => JSON.stringify({
                name: 'Tesco British Whole Milk',
                brand: 'Tesco',
                category: 'Dairy & Eggs',
                suggested_quantity: 2.27,
                suggested_unit: 'l',
                expiry_date: '2026-09-12'
              })
            }
          })
        })
      };
    })
  };
});

describe('AI Image Recognition (POST /api/products/identify-image)', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
    vi.clearAllMocks();
  });

  it('fails with 400 if image data is missing', async () => {
    const res = await request(app)
      .post('/api/products/identify-image')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Image data.*required/i);
  });

  it('fails with 400 if Gemini API key is not configured', async () => {
    const res = await request(app)
      .post('/api/products/identify-image')
      .send({ image: 'data:image/jpeg;base64,dGVzdA==' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Gemini API key is not configured/i);
  });

  it('successfully identifies product when Gemini API key is provided', async () => {
    setSetting('gemini_api_key', 'test-api-key');

    const res = await request(app)
      .post('/api/products/identify-image')
      .send({
        image: 'data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.product.name).toBe('Tesco British Whole Milk');
    expect(res.body.product.brand).toBe('Tesco');
    expect(res.body.product.category).toBe('Dairy & Eggs');
    expect(res.body.product.suggested_quantity).toBe(2.27);
    expect(res.body.product.suggested_unit).toBe('l');
    expect(res.body.product.expiry_date).toBe('2026-09-12');
  });

  it('includes simplified product name instructions in PRODUCT_IDENTIFIER_PROMPT', async () => {
    const { PRODUCT_IDENTIFIER_PROMPT } = await import('../../src/server/services/imageRecognizer.js');
    expect(PRODUCT_IDENTIFIER_PROMPT).toContain('without brand, packaging size, weight');
    expect(PRODUCT_IDENTIFIER_PROMPT).toContain('Never include brand or weight/size in "name"');
  });
});
