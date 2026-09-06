export interface ProductLookupResult {
  found: boolean;
  barcode: string;
  name: string;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  suggested_quantity: number;
  suggested_unit: string;
}

export function parseQuantityString(raw?: string): { quantity: number; unit: string } {
  if (!raw || typeof raw !== 'string') {
    return { quantity: 1, unit: 'pcs' };
  }

  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { quantity: 1, unit: 'pcs' };
  }

  // Check for unit matches like: 500g, 1.5kg, 750ml, 1l, 4 cans, 6 bottles, 2 packs
  const match = trimmed.match(/^([\d.,]+)\s*([a-z]+)?$/i);
  if (match) {
    const num = parseFloat(match[1].replace(',', '.'));
    const unitPart = match[2] ? match[2].toLowerCase() : '';

    if (!isNaN(num)) {
      if (unitPart === 'g' || unitPart === 'gr' || unitPart === 'gram' || unitPart === 'grams') {
        return { quantity: num, unit: 'g' };
      }
      if (unitPart === 'kg' || unitPart === 'kilo' || unitPart === 'kilogram' || unitPart === 'kilograms') {
        return { quantity: num, unit: 'kg' };
      }
      if (unitPart === 'ml' || unitPart === 'millilitre' || unitPart === 'millilitres') {
        return { quantity: num, unit: 'ml' };
      }
      if (unitPart === 'l' || unitPart === 'lt' || unitPart === 'liter' || unitPart === 'litres' || unitPart === 'litre') {
        return { quantity: num, unit: 'l' };
      }
      if (unitPart.startsWith('can')) {
        return { quantity: num, unit: 'cans' };
      }
      if (unitPart.startsWith('bottle')) {
        return { quantity: num, unit: 'bottles' };
      }
      if (unitPart.startsWith('pack')) {
        return { quantity: num, unit: 'packs' };
      }
      if (unitPart.startsWith('box')) {
        return { quantity: num, unit: 'boxes' };
      }
      if (unitPart.startsWith('bag')) {
        return { quantity: num, unit: 'bags' };
      }
      if (unitPart) {
        return { quantity: num, unit: unitPart };
      }
      return { quantity: num, unit: 'pcs' };
    }
  }

  return { quantity: 1, unit: 'pcs' };
}

export async function lookupBarcode(barcode: string): Promise<ProductLookupResult> {
  const cleanBarcode = barcode.trim();
  const fallback: ProductLookupResult = {
    found: false,
    barcode: cleanBarcode,
    name: '',
    brand: null,
    category: null,
    image_url: null,
    suggested_quantity: 1,
    suggested_unit: 'pcs'
  };

  if (!cleanBarcode) {
    return fallback;
  }

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'PantryHubUK/1.0 (HomeLab; https://github.com/vicio/pantry-app)'
      }
    });

    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as any;
    if (!data || data.status !== 1 || !data.product) {
      return fallback;
    }

    const p = data.product;
    const name = p.product_name_en || p.product_name || '';
    const brand = p.brands || null;
    const category = p.categories || null;
    const image_url = p.image_front_url || p.image_url || null;

    const { quantity, unit } = parseQuantityString(p.quantity);

    return {
      found: true,
      barcode: cleanBarcode,
      name,
      brand,
      category,
      image_url,
      suggested_quantity: quantity,
      suggested_unit: unit
    };
  } catch {
    return fallback;
  }
}
