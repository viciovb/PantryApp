import { describe, it, expect, vi, beforeEach } from 'vitest';
import { lookupBarcode, parseQuantityString } from '../../src/server/services/openFoodFacts.js';

describe('Open Food Facts UK Lookup', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should parse quantity string properly', () => {
    expect(parseQuantityString('500g')).toEqual({ quantity: 500, unit: 'g' });
    expect(parseQuantityString('1.5 kg')).toEqual({ quantity: 1.5, unit: 'kg' });
    expect(parseQuantityString('1L')).toEqual({ quantity: 1, unit: 'l' });
    expect(parseQuantityString('750 ml')).toEqual({ quantity: 750, unit: 'ml' });
    expect(parseQuantityString('4 cans')).toEqual({ quantity: 4, unit: 'cans' });
    expect(parseQuantityString('6 bottles')).toEqual({ quantity: 6, unit: 'bottles' });
    expect(parseQuantityString('2 packs')).toEqual({ quantity: 2, unit: 'packs' });
    expect(parseQuantityString('')).toEqual({ quantity: 1, unit: 'pcs' });
  });

  it('should parse UK product response correctly', async () => {
    const mockResponse = {
      status: 1,
      product: {
        product_name_en: 'British Whole Milk 2 Pints 1.136L',
        brands: 'Tesco',
        categories: 'Dairy, Milks, Fresh Milks',
        image_front_url: 'https://images.openfoodfacts.org/milk.jpg',
        quantity: '1.136 l'
      }
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse
    } as any);

    const result = await lookupBarcode('5051007000000');
    expect(result.found).toBe(true);
    expect(result.barcode).toBe('5051007000000');
    expect(result.name).toBe('British Whole Milk 2 Pints 1.136L');
    expect(result.brand).toBe('Tesco');
    expect(result.category).toBe('Dairy, Milks, Fresh Milks');
    expect(result.image_url).toBe('https://images.openfoodfacts.org/milk.jpg');
    expect(result.suggested_quantity).toBe(1.136);
    expect(result.suggested_unit).toBe('l');
  });

  it('should fallback to product_name if product_name_en is missing', async () => {
    const mockResponse = {
      status: 1,
      product: {
        product_name: 'Cheddar Cheese Extra Mature',
        brands: 'Cathedral City',
        image_url: 'https://images.openfoodfacts.org/cheese.jpg',
        quantity: '350g'
      }
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse
    } as any);

    const result = await lookupBarcode('5010000000000');
    expect(result.found).toBe(true);
    expect(result.name).toBe('Cheddar Cheese Extra Mature');
    expect(result.brand).toBe('Cathedral City');
    expect(result.suggested_quantity).toBe(350);
    expect(result.suggested_unit).toBe('g');
  });

  it('should handle product not found gracefully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 0 })
    } as any);

    const result = await lookupBarcode('0000000000000');
    expect(result.found).toBe(false);
    expect(result.barcode).toBe('0000000000000');
    expect(result.name).toBe('');
  });

  it('should fallback to UPCitemdb when Open Food Facts returns not found', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 0 }) // OFF
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 0 }) // OPF
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          code: 'OK',
          total: 1,
          items: [
            {
              title: 'Fairy Original Washing Up Liquid 433ml',
              brand: 'Fairy',
              category: 'Household Supplies > Dishwashing',
              images: ['https://example.com/fairy.jpg']
            }
          ]
        }) // UPCitemdb
      } as any);

    const result = await lookupBarcode('5413149179374');
    expect(result.found).toBe(true);
    expect(result.name).toBe('Fairy Original Washing Up Liquid 433ml');
    expect(result.brand).toBe('Fairy');
    expect(result.category).toBe('Household Supplies > Dishwashing');
    expect(result.image_url).toBe('https://example.com/fairy.jpg');
    expect(result.suggested_quantity).toBe(433);
    expect(result.suggested_unit).toBe('ml');
  });
});
