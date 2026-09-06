import { GoogleGenerativeAI } from '@google/generative-ai';
import { getDatabase } from '../db/index.js';
import { getItems, PantryItem } from '../db/items.js';
import { getSetting } from '../db/settings.js';

export interface RecipeItem {
  title: string;
  description: string;
  prep_time: string;
  ingredients_used: string[];
  source_site: string;
  recipe_url: string;
}

export interface SuggestedRecipeResult {
  selected_ingredients: Array<{
    id: number;
    name: string;
    is_expiring: boolean;
  }>;
  recipes: RecipeItem[];
  source: 'gemini' | 'curated_fallback';
}

export function buildUkRecipeSearchUrl(recipeTitle: string): string {
  const query = encodeURIComponent(recipeTitle).replace(/%20/g, '+');
  return `https://www.bbcgoodfood.com/search?q=${query}`;
}

export function pickPantryIngredients(preferredIds?: number[], count = 4): PantryItem[] {
  const all = getItems();
  if (all.length === 0) return [];

  if (preferredIds && preferredIds.length > 0) {
    const map = new Map(all.map(i => [i.id, i]));
    const selected: PantryItem[] = [];
    for (const id of preferredIds) {
      const item = map.get(id);
      if (item) selected.push(item);
    }
    if (selected.length > 0) return selected;
  }

  // Prioritize expiring items (<= 3 days)
  const thresholdDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const expiring: PantryItem[] = [];
  const normal: PantryItem[] = [];

  for (const item of all) {
    if (item.expiry_date && item.expiry_date <= thresholdDate) {
      expiring.push(item);
    } else {
      normal.push(item);
    }
  }

  // Shuffle both
  expiring.sort(() => Math.random() - 0.5);
  normal.sort(() => Math.random() - 0.5);

  const combined = [...expiring, ...normal];
  return combined.slice(0, count);
}

function generateCuratedRecipes(ingredients: PantryItem[]): RecipeItem[] {
  const names = ingredients.map(i => i.name);
  const main1 = names[0] || 'Seasonal Veg';
  const main2 = names[1] || 'Pantry Staple';
  const main3 = names[2] || 'Herb & Spice';
  const main4 = names[3] || 'Cheese';

  return [
    {
      title: `Classic ${main1} & ${main2} Traybake`,
      description: `A comforting British weeknight traybake roasting ${main1} and ${main2} with olive oil, salt, and crisp golden edges.`,
      prep_time: '35 mins',
      ingredients_used: [main1, main2].filter(Boolean),
      source_site: 'BBC Good Food',
      recipe_url: buildUkRecipeSearchUrl(`${main1} and ${main2} traybake`)
    },
    {
      title: `Hearty ${main1}, ${main2} & ${main3} Skillet Stew`,
      description: `Slow-simmered one-pan skillet bringing together rich flavours of ${main1} complemented by ${main3}.`,
      prep_time: '40 mins',
      ingredients_used: [main1, main2, main3].filter(Boolean),
      source_site: 'BBC Good Food',
      recipe_url: buildUkRecipeSearchUrl(`${main1} and ${main3} stew`)
    },
    {
      title: `Creamy ${main1} & ${main4} Bake`,
      description: `Tender ${main1} baked with a luscious, bubbling golden crust—simple comfort food at its finest.`,
      prep_time: '30 mins',
      ingredients_used: [main1, main4].filter(Boolean),
      source_site: 'BBC Good Food',
      recipe_url: buildUkRecipeSearchUrl(`${main1} ${main4} bake`)
    },
    {
      title: `Quick Warm ${main2} & ${main3} Salad with ${main1}`,
      description: `Light, nutritious pan-seared warm bowl featuring fresh ${main2} tossed with seasoned ${main1}.`,
      prep_time: '20 mins',
      ingredients_used: [main1, main2, main3].filter(Boolean),
      source_site: 'BBC Good Food',
      recipe_url: buildUkRecipeSearchUrl(`${main2} and ${main1} warm salad`)
    },
    {
      title: `Rustic ${main1} Frittata / Hash with ${main2}`,
      description: `A British kitchen staple perfect for using up pantry items in a savoury, flavour-packed skillet.`,
      prep_time: '25 mins',
      ingredients_used: [main1, main2].filter(Boolean),
      source_site: 'BBC Good Food',
      recipe_url: buildUkRecipeSearchUrl(`${main1} and ${main2} frittata`)
    }
  ];
}

export async function suggestRecipes(preferredIds?: number[]): Promise<SuggestedRecipeResult> {
  const selectedItems = pickPantryIngredients(preferredIds);

  if (selectedItems.length === 0) {
    return {
      selected_ingredients: [],
      recipes: [],
      source: 'curated_fallback'
    };
  }

  const thresholdDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const selected_ingredients = selectedItems.map(item => ({
    id: item.id,
    name: item.name,
    is_expiring: Boolean(item.expiry_date && item.expiry_date <= thresholdDate)
  }));

  const cacheKey = selectedItems.map(i => i.name.toLowerCase()).sort().join('|');
  const db = getDatabase();

  // Check cache
  const cachedRow = db.prepare('SELECT recipes_json, cached_at FROM recipe_cache WHERE query_key = ?').get(cacheKey) as { recipes_json: string; cached_at: number } | undefined;
  if (cachedRow) {
    const ageDays = (Date.now() - cachedRow.cached_at) / (1000 * 60 * 60 * 24);
    if (ageDays < 7) {
      try {
        const recipes = JSON.parse(cachedRow.recipes_json) as RecipeItem[];
        return {
          selected_ingredients,
          recipes,
          source: 'curated_fallback'
        };
      } catch {
        // invalid cache, continue
      }
    }
  }

  const apiKey = getSetting('gemini_api_key') || process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const ai = new GoogleGenerativeAI(apiKey);
      const model = ai.getGenerativeModel({ model: 'gemini-1.5-flash' });

      const prompt = `You are an expert UK home cook. Suggest exactly 5 delicious recipes tailored for a British household that use some or all of the following pantry ingredients:
${selectedItems.map(i => `- ${i.name} (${i.quantity} ${i.unit})`).join('\n')}

Rules:
1. Suggest exactly 5 distinct recipe ideas.
2. Return ONLY a valid JSON array of 5 objects, with NO markdown backticks or commentary.
3. Each object must strictly have these fields:
   - "title": (string) British recipe title
   - "description": (string) 1-2 sentence appetizing description
   - "prep_time": (string, e.g. "25 mins")
   - "ingredients_used": (array of strings, matched from the pantry list)

JSON format:
[
  { "title": "...", "description": "...", "prep_time": "...", "ingredients_used": ["..."] }
]`;

      const response = await model.generateContent(prompt);
      const text = response.response.text().trim();
      const cleaned = text.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/, '').trim();

      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const recipes: RecipeItem[] = parsed.slice(0, 5).map(r => ({
          title: String(r.title || 'UK Pantry Special'),
          description: String(r.description || ''),
          prep_time: String(r.prep_time || '30 mins'),
          ingredients_used: Array.isArray(r.ingredients_used) ? r.ingredients_used.map(String) : [],
          source_site: 'BBC Good Food',
          recipe_url: buildUkRecipeSearchUrl(r.title || 'recipes')
        }));

        db.prepare(`
          INSERT INTO recipe_cache (query_key, recipes_json, cached_at)
          VALUES (?, ?, ?)
          ON CONFLICT(query_key) DO UPDATE SET recipes_json = excluded.recipes_json, cached_at = excluded.cached_at
        `).run(cacheKey, JSON.stringify(recipes), Date.now());

        return {
          selected_ingredients,
          recipes,
          source: 'gemini'
        };
      }
    } catch {
      // Fallback on AI error
    }
  }

  // Fallback curated recipes
  const recipes = generateCuratedRecipes(selectedItems);

  db.prepare(`
    INSERT INTO recipe_cache (query_key, recipes_json, cached_at)
    VALUES (?, ?, ?)
    ON CONFLICT(query_key) DO UPDATE SET recipes_json = excluded.recipes_json, cached_at = excluded.cached_at
  `).run(cacheKey, JSON.stringify(recipes), Date.now());

  return {
    selected_ingredients,
    recipes,
    source: 'curated_fallback'
  };
}
