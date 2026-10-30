import { getSetting } from '../db/settings.js';
import { generateContentWithFallback } from './geminiClient.js';
import { sanitizeProductName } from './receiptScanner.js';

export interface IdentifiedProduct {
  name: string;
  brand: string | null;
  category: string | null;
  suggested_quantity: number;
  suggested_unit: string;
  expiry_date: string | null;
}

export const PRODUCT_IDENTIFIER_PROMPT = `You are an expert UK pantry and supermarket inventory assistant.
Analyze this photo of a product, food packaging, bottle, box, produce, or supermarket receipt.

Extract or infer the following information in strict JSON format:
- "name": Concise simplified product name in Title Case without brand, packaging size, weight, or marketing slogans (e.g. "Whole Milk", "Cheddar Cheese", "Chopped Tomatoes", "Bananas", "Rigatoni", "French Fries", "Toothpaste"). Never include brand or weight/size in "name".
- "brand": The manufacturer or supermarket brand if visible (e.g. "Tesco", "Sainsbury's", "Heinz", "Lurpak", "M&S", "Waitrose"), or null if unbranded fresh produce.
- "category": Choose the single most fitting category among: "Produce", "Bakery", "Dairy & Eggs", "Meat & Fish", "Pantry Staples", "Canned Goods", "Snacks & Sweets", "Beverages", "Frozen", "Household", "Other".
- "suggested_quantity": A positive number representing package size/count (e.g. 400, 1, 500, 2, 6). Default to 1 if not clearly specified.
- "suggested_unit": The appropriate unit from: "g", "kg", "ml", "l", "pcs", "cans", "packs", "bottles", "boxes", "jars", "loaves", "slices".
- "expiry_date": If a "Best Before" or "Use By" date is visible on the package, format as "YYYY-MM-DD". If only day and month are shown, infer the current or next upcoming year. If not visible, return null.

Return ONLY valid JSON with NO markdown backticks or commentary:
{
  "name": "...",
  "brand": "..." | null,
  "category": "..." | null,
  "suggested_quantity": 1,
  "suggested_unit": "...",
  "expiry_date": "YYYY-MM-DD" | null
}`;

export async function identifyProductImage(
  imageBase64: string,
  mimeType: string = 'image/jpeg'
): Promise<IdentifiedProduct> {
  const apiKey = getSetting('gemini_api_key') || process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Gemini API key is not configured. Please add your Gemini API key in Settings & Backup.');
  }

  // Strip data URL prefix if present (e.g. data:image/jpeg;base64,...)
  let cleanData = imageBase64;
  let detectedMime = mimeType;

  const dataUrlMatch = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    detectedMime = dataUrlMatch[1];
    cleanData = dataUrlMatch[2];
  }

  const prompt = PRODUCT_IDENTIFIER_PROMPT;

  const imagePart = {
    inlineData: {
      data: cleanData,
      mimeType: detectedMime || 'image/jpeg'
    }
  };

  const text = (await generateContentWithFallback(apiKey, [prompt, imagePart])).trim();

  // Strip markdown code fences if present
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  try {
    const parsed = JSON.parse(cleaned);
    const cleanedName = typeof parsed.name === 'string' && parsed.name.trim()
      ? sanitizeProductName(parsed.name)
      : 'Unlabeled Item';
    return {
      name: cleanedName || 'Unlabeled Item',
      brand: null,
      category: typeof parsed.category === 'string' && parsed.category.trim() ? parsed.category.trim() : 'Pantry Staples',
      suggested_quantity: typeof parsed.suggested_quantity === 'number' && parsed.suggested_quantity > 0 ? parsed.suggested_quantity : 1,
      suggested_unit: typeof parsed.suggested_unit === 'string' && parsed.suggested_unit.trim() ? parsed.suggested_unit.trim() : 'pcs',
      expiry_date: typeof parsed.expiry_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.expiry_date) ? parsed.expiry_date : null
    };
  } catch (err) {
    console.error('Failed to parse Gemini vision response:', text);
    throw new Error('AI was unable to extract structured product information from the photo. Please try another angle or enter details manually.');
  }
}
