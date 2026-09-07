import { getSetting } from '../db/settings.js';
import { generateContentWithFallback } from './geminiClient.js';
import { inferCategory } from './categorizer.js';

export interface ScannedReceiptItem {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  location: 'Frigo' | 'Freezer' | 'Dispensa' | 'Cantina';
}

export interface ExtractedReceiptResult {
  store: string | null;
  date: string | null;
  items: ScannedReceiptItem[];
}

export function inferLocationForCategory(cat: string): 'Frigo' | 'Freezer' | 'Dispensa' | 'Cantina' {
  const c = (cat || '').toLowerCase();
  if (
    c.includes('dairy') ||
    c.includes('milk') ||
    c.includes('cheese') ||
    c.includes('yogurt') ||
    c.includes('meat') ||
    c.includes('poultry') ||
    c.includes('fish') ||
    c.includes('seafood') ||
    c.includes('fresh') ||
    c.includes('chilled') ||
    c.includes('salumi') ||
    c.includes('affettat')
  ) {
    return 'Frigo';
  }
  if (c.includes('frozen') || c.includes('surgelat') || c.includes('gelato') || c.includes('ice cream')) {
    return 'Freezer';
  }
  if (c.includes('wine') || c.includes('vino') || c.includes('alcohol') || c.includes('liquor') || c.includes('birra') || c.includes('beer')) {
    return 'Cantina';
  }
  return 'Dispensa';
}

export async function scanReceiptImage(
  imageBase64: string,
  mimeType: string = 'image/jpeg'
): Promise<ExtractedReceiptResult> {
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

  const prompt = `You are an expert supermarket receipt OCR and pantry inventory parser.
Analyze this photo of a supermarket receipt (scontrino fiscale / receipt).

Extract ALL individual food, grocery, beverage, and household products listed on the receipt.

STRICT FILTERING RULES:
1. IGNORE all non-product lines: totals, subtotals, VAT/IVA lines, barcode numbers, payment methods (carte, contanti, bancomat), cashier details, store addresses, discounts, coupons, loyalty points (punti fedeltà).
2. Clean up cash register abbreviations into readable, normalized product names:
   - e.g. "LATTE PS 1L" -> "Latte Parzialmente Scremato 1L"
   - e.g. "PASTA PENNE RIG 500G" -> "Pasta Penne Rigate 500g"
   - e.g. "PASSATA POMOD. 700G" -> "Passata di Pomodoro 700g"
   - e.g. "BANANE SFUSO" -> "Banane"
   - e.g. "PETTO POLLO BIO" -> "Petto di Pollo Bio"
3. For each product, specify:
   - "name": Clean, intelligible product name
   - "quantity": Number of units bought (default 1 if not explicitly multiplied, e.g. "2 x 1.50" -> quantity 2)
   - "unit": "pcs", "kg", "g", "l", "ml", "packs", "cans", "bottles", "boxes"
   - "category": Best fitting category from: "Produce", "Bakery", "Dairy & Eggs", "Meat & Fish", "Pantry Staples", "Canned Goods", "Snacks & Sweets", "Beverages", "Frozen", "Household", "Other"
   - "location": "Frigo", "Freezer", "Dispensa", or "Cantina" based on where this food should be stored.

Also extract the store name and date if visible.

Return ONLY a valid JSON object with NO markdown backticks or commentary:
{
  "store": "Supermarket Name" | null,
  "date": "YYYY-MM-DD" | null,
  "items": [
    {
      "name": "Product Name",
      "quantity": 1,
      "unit": "pcs",
      "category": "Category",
      "location": "Dispensa"
    }
  ]
}`;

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
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

    const items: ScannedReceiptItem[] = [];

    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const rawName = typeof raw.name === 'string' ? raw.name.trim() : '';
      if (!rawName) continue;

      const rawCategory = typeof raw.category === 'string' && raw.category.trim()
        ? raw.category.trim()
        : inferCategory(rawName);

      const validLocations = ['Frigo', 'Freezer', 'Dispensa', 'Cantina'] as const;
      const rawLocation = typeof raw.location === 'string' && validLocations.includes(raw.location as any)
        ? (raw.location as 'Frigo' | 'Freezer' | 'Dispensa' | 'Cantina')
        : inferLocationForCategory(rawCategory);

      const quantity = typeof raw.quantity === 'number' && raw.quantity > 0
        ? raw.quantity
        : parseFloat(raw.quantity) || 1;

      const unit = typeof raw.unit === 'string' && raw.unit.trim()
        ? raw.unit.trim().slice(0, 50)
        : 'pcs';

      items.push({
        name: rawName.slice(0, 255),
        quantity,
        unit,
        category: rawCategory.slice(0, 100),
        location: rawLocation
      });
    }

    return {
      store: typeof parsed.store === 'string' && parsed.store.trim() ? parsed.store.trim() : null,
      date: typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date.trim()) ? parsed.date.trim() : null,
      items
    };
  } catch (err) {
    console.error('Failed to parse Gemini receipt response:', text);
    throw new Error('AI was unable to extract items from the receipt. Please ensure the receipt is well-lit, fully visible, and try again.');
  }
}
