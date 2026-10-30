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

export const RECEIPT_PARSER_PROMPT = `You are an expert supermarket receipt OCR, online grocery order screenshot reader, and pantry inventory parser.
Analyze this image, which may be a photo of a physical supermarket receipt (scontrino fiscale / receipt) OR a screenshot of an online grocery order / shopping basket / delivery app (e.g. Morrisons, Tesco, Sainsbury's, Ocado, Asda, Waitrose, Amazon Fresh, Esselunga, Deliveroo).

Extract ALL individual food, grocery, beverage, and household products listed in the image.

STRICT FILTERING & SIMPLIFICATION RULES:
1. IGNORE all non-product lines and UI chrome: totals, subtotals, VAT/IVA lines, barcode numbers, payment methods (carte, contanti, bancomat), cashier details, store addresses, discounts, coupons, loyalty points (punti fedeltà), delivery slots, buttons, "Add to trolley", navigation bars, or substitution headers.
2. Output ONLY the generic, minimal product name in Title Case in the "name" field — NEVER include brands, store names, ranges, weights, or marketing fluff:
   - STRICTLY STRIP all brand names, manufacturer names, supermarket names, and sub-brand/range lines (e.g. Morrisons, Morrisons Savers, Morrisons The Best, Morrisons The Greengrocer's On Market Street, Tesco, Tesco Finest, Sainsbury's, Asda, Waitrose, M&S, Barilla, McCain, Colgate, De Cecco, Napolina, Mutti, Filippo Berio, Heinz, Findus, Muller, Lurpak, San Benedetto, Coca-Cola, Coca Cola, Pepsi, Andrex, Philadelphia, Dairylea, Herta, Kinder, Kinder Pingui, Little Dish, Montorsi, Peppa Pig, Alpro, Nutmeg, Poppi, St. Pierre, Crosta & Mollica, Crosta Mollica, Dr. Oetker, Ristorante, Young's, Youngs Gastro, Galbani, Giovanni Rana, Rana, Deli Kitchen).
   - STRICTLY STRIP all weights, volumes, packaging sizes, percentages, or piece counts from the "name" field (e.g. 500g, 1kg, 1L, 700g, 6pz, 330ml, 100%, 4 pack, 6x). Record the physical measurement in the "quantity" and "unit" fields, NEVER in "name".
   - STRICTLY STRIP all promotional, origin, and marketing adjectives (e.g. "British", "Italian", "Free Range", "Medium", "Classic", "Original", "Original Soft", "Extra Crisp", "Crispy", "Triple Action", "Xtra White", "Gusto Classico", "Super Crunch", "Original Recipe", "With Bits", "No Sugar Long Life Dairy Free", "Complete Clean", "Yorkshire Vale Still Spring", "Finely", "Top To Toe", "Sour Dough", "Gastro", "Deli Herb", "Kids", "Pots", "Pasta").
   - KEEP ONLY the essential generic product name that defines what the item is (e.g. "Rigatoni", "French Fries", "Toothpaste", "Toothpaste Children", "Passata di Pomodoro", "Latte Parzialmente Scremato", "Acqua Naturale", "Petto di Pollo", "Strawberries", "Green Beans", "Orange Juice", "Cream Cheese", "Toilet Paper", "Kitchen Towel", "Still Water", "Chopped Tomatoes", "Pesto", "Linguine", "Tortiglioni", "Margherita Pizza", "Pepperoni Pizza", "Tempura Fish", "Cheese Slices", "Frankfurter Sausages", "Chocolate Sponge", "Chicken Korma", "Cooked Ham", "Baby Leaf Salad", "Beef & Pork Mince", "Strawberry Yoghurt", "Oat Drink", "Dark Chocolate Chips", "Baby Wash", "Sparkling Drink", "Hot Dog Rolls").
   - PRESERVE the original language of the product/receipt (Italian for Italian receipts/screenshots, English for English receipts/screenshots) formatted in clean Title Case.
   Examples of naming:
   - "BARILLA RIGATONI 500G" -> "Rigatoni"
   - "DE CECCO PENNE RIGATE 500G" -> "Penne Rigate"
   - "MCCAIN CRISPY FRENCH FRIES 1.5KG" -> "French Fries"
   - "COLGATE TRIPLE ACTION XTRA WHITE" -> "Toothpaste"
   - "COLGATE KIDS TOOTHPASTE 50ML" -> "Toothpaste Children"
   - "MUTTI PASSATA POMOD. 700G" -> "Passata di Pomodoro"
   - "MUTTI FINELY CHOPPED TOMATOES 400G" -> "Chopped Tomatoes"
   - "MORRISONS THE GREENGROCER'S ON MARKET STREET STRAWBERRIES 400G" -> "Strawberries"
   - "MORRISONS SAVERS GREEN BEANS 220G" -> "Green Beans"
   - "MORRISONS 100% ORANGE JUICE WITH BITS 1L" -> "Orange Juice"
   - "PHILADELPHIA ORIGINAL SOFT CREAM CHEESE 165G" -> "Cream Cheese"
   - "ANDREX COMPLETE CLEAN TOILET TISSUE 9 ROLLS" -> "Toilet Paper"
   - "ALPRO OAT NO SUGAR LONG LIFE DAIRY FREE DRINK 1L" -> "Oat Drink"
   - "DR. OETKER RISTORANTE PEPPERONI-SALAME PIZZA" -> "Pepperoni Pizza"
   - "CROSTA MOLLICA MARGHERITA SOUR DOUGH PIZZA" -> "Margherita Pizza"
   - "LATTE PS 1L" -> "Latte Parzialmente Scremato"
   - "BANANE SFUSO" -> "Banane"
   - "SAN BENEDETTO ACQUA NAT 1.5L" -> "Acqua Naturale"
   - "HEINZ BAKED BEANS 415G" -> "Baked Beans"
   - "LURPAK BUTTER SLIGHTLY SALTED 250G" -> "Butter"
3. For each product, specify:
   - "name": Concise simplified generic product name without brand, weight, or package size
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

const BRAND_PREFIX_PATTERNS: RegExp[] = [
  /^morrisons\s+the\s+greengrocer'?s\s+on\s+market\s+street\s+/i,
  /^morrisons\s+the\s+best\s+/i,
  /^morrisons\s+savers\s+/i,
  /^morrisons\s+yorkshire\s+vale\s+/i,
  /^morrisons\s+british\s+/i,
  /^morrisons\s+/i,
  /^tesco\s+finest\s+/i,
  /^tesco\s+british\s+/i,
  /^tesco\s+/i,
  /^sainsbury'?s\s+taste\s+the\s+difference\s+/i,
  /^sainsbury'?s\s+stamford\s+street\s+/i,
  /^sainsbury'?s\s+british\s+/i,
  /^sainsbury'?s\s+/i,
  /^asda\s+extra\s+special\s+/i,
  /^asda\s+just\s+essentials\s+/i,
  /^asda\s+/i,
  /^waitrose\s+duchy\s+organic\s+/i,
  /^waitrose\s+essential\s+/i,
  /^waitrose\s+/i,
  /^m&s\s+/i,
  /^marks\s+&\s+spencer\s+/i,
  /^aldi\s+/i,
  /^lidl\s+/i,
  /^ocado\s+/i,
  /^esselunga\s+/i,
  /^coop\s+/i,
  /^conad\s+/i,
  /^barilla\s+pasta\s+/i,
  /^barilla\s+/i,
  /^de\s+cecco\s+/i,
  /^napolina\s+/i,
  /^garofalo\s+/i,
  /^rumo\s+/i,
  /^rummo\s+/i,
  /^mutti\s+finely\s+/i,
  /^mutti\s+/i,
  /^filippo\s+berio\s+classic\s+/i,
  /^filippo\s+berio\s+/i,
  /^giovanni\s+rana\s+/i,
  /^rana\s+fresh\s+/i,
  /^rana\s+/i,
  /^galbani\s+italian\s+/i,
  /^galbani\s+/i,
  /^heinz\s+/i,
  /^mccain\s+crispy\s+/i,
  /^mccain\s+/i,
  /^colgate\s+/i,
  /^andrex\s+complete\s+clean\s+/i,
  /^andrex\s+/i,
  /^philadelphia\s+original\s+soft\s+/i,
  /^philadelphia\s+original\s+/i,
  /^philadelphia\s+/i,
  /^dairylea\s+/i,
  /^herta\s+classic\s+/i,
  /^herta\s+/i,
  /^kinder\s+pingui\s+/i,
  /^kinder\s+/i,
  /^little\s+dish\s+/i,
  /^montorsi\s+deli\s+herb\s+/i,
  /^montorsi\s+/i,
  /^peppa\s+pig\s+kids\s+/i,
  /^peppa\s+pig\s+/i,
  /^alpro\s+/i,
  /^nutmeg\s+/i,
  /^poppi\s+/i,
  /^st\.?\s+pierre\s+/i,
  /^crosta\s*&?\s*mollica\s+/i,
  /^dr\.?\s*oetker\s+ristorante\s+/i,
  /^dr\.?\s*oetker\s+/i,
  /^young'?s\s+gastro\s+/i,
  /^young'?s\s+/i,
  /^deli\s+kitchen\s+/i,
  /^lurpak\s+/i,
  /^findus\s+/i,
  /^muller\s+/i,
  /^müller\s+/i,
  /^mulino\s+bianco\s+/i,
  /^san\s+benedetto\s+/i
];

export function sanitizeProductName(raw: string): string {
  let cleaned = (raw || '').trim();
  if (!cleaned) return '';

  // Strip trailing or embedded weights/volumes (e.g. "500g", "1.5kg", "2.27L", "330ml", "6x330ml", "4 pack")
  cleaned = cleaned
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:x\s*\d+(?:[.,]\d+)?)?\s*(?:kg|g|gr|mg|l|lt|ml|cl|oz|lb|pz|pcs|packs?|cans?|bottles?|rolls?|sheets?)\b/gi, '')
    .replace(/\b100%\s+/gi, '')
    .replace(/\s+with\s+bits\b/gi, '')
    .replace(/\b(?:free\s+range|british)\s+/gi, '')
    .trim();

  // Apply brand prefix stripping iteratively
  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of BRAND_PREFIX_PATTERNS) {
      const next = cleaned.replace(pattern, '').trim();
      if (next && next !== cleaned) {
        cleaned = next;
        changed = true;
      }
    }
  }

  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
  return cleaned || raw.trim();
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

  const prompt = RECEIPT_PARSER_PROMPT;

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
      const rawName = typeof raw.name === 'string' ? sanitizeProductName(raw.name) : '';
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

      const cleanName = rawName.slice(0, 255);
      const existingIdx = items.findIndex(
        i => i.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (existingIdx !== -1) {
        items[existingIdx].quantity = Math.round((items[existingIdx].quantity + quantity) * 100) / 100;
      } else {
        items.push({
          name: cleanName,
          quantity,
          unit,
          category: rawCategory.slice(0, 100),
          location: rawLocation
        });
      }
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
