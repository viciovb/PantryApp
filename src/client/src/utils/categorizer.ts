export const STANDARD_CATEGORIES = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Fish',
  'Bakery',
  'Pantry Staples',
  'Canned Goods',
  'Snacks & Sweets',
  'Beverages',
  'Frozen',
  'Household & Cleaning',
  'Other'
] as const;

export type StandardCategory = (typeof STANDARD_CATEGORIES)[number];

export const CATEGORY_ICONS: Record<string, string> = {
  'Produce': '🥦',
  'Dairy & Eggs': '🥛',
  'Meat & Fish': '🥩',
  'Bakery': '🍞',
  'Pantry Staples': '🌾',
  'Canned Goods': '🥫',
  'Snacks & Sweets': '🍪',
  'Beverages': '🧃',
  'Frozen': '❄️',
  'Household & Cleaning': '🧼',
  'Other': '📦'
};

const CATEGORY_KEYWORDS: Record<StandardCategory, string[]> = {
  'Dairy & Eggs': [
    'milk', 'latte', 'cheese', 'cheddar', 'formaggio', 'yogurt', 'yoghurt', 'butter',
    'burro', 'egg', 'eggs', 'uovo', 'uova', 'cream', 'panna', 'mozzarella', 'parmesan',
    'parmigiano', 'grana', 'ricotta', 'brie', 'camembert', 'gouda', 'feta', 'kefir',
    'sour cream', 'mascarpone', 'gorgonzola', 'dairy', 'quark', 'stracchino'
  ],
  'Produce': [
    'apple', 'apples', 'mela', 'mele', 'banana', 'bananas', 'banane', 'tomato', 'tomatoes',
    'pomodoro', 'pomodori', 'potato', 'potatoes', 'patata', 'patate', 'onion', 'onions',
    'cipolla', 'cipolle', 'carrot', 'carrots', 'carota', 'carote', 'garlic', 'aglio',
    'lettuce', 'insalata', 'lemon', 'lemons', 'limone', 'limoni', 'orange', 'oranges',
    'arancia', 'arance', 'berry', 'berries', 'strawberry', 'strawberries', 'fragola', 'fragole',
    'blueberry', 'blueberries', 'mirtilli', 'raspberry', 'lampone', 'avocado', 'cucumber',
    'cetriolo', 'pepper', 'peppers', 'peperone', 'peperoni', 'spinach', 'spinaci', 'broccoli',
    'courgette', 'zucchini', 'zucchine', 'mushroom', 'mushrooms', 'fungo', 'funghi',
    'salad', 'celery', 'sedano', 'herbs', 'basil', 'basilico', 'parsley', 'prezzemolo',
    'grape', 'grapes', 'uva', 'fruit', 'frutta', 'vegetable', 'vegetables', 'verdura', 'verdure',
    'lime', 'pear', 'pears', 'pera', 'pere', 'peach', 'pesca', 'plum', 'susina', 'cabbage', 'cavolo'
  ],
  'Bakery': [
    'bread', 'pane', 'loaf', 'loaves', 'toast', 'bagel', 'bagels', 'baguette', 'croissant',
    'focaccia', 'roll', 'rolls', 'panino', 'panini', 'pancake', 'pancakes', 'waffle', 'waffles',
    'pita', 'pitta', 'wrap', 'wraps', 'brioche', 'crumpet', 'crumpets', 'muffin', 'muffins',
    'sourdough', 'ciabatta', 'bakery', 'buns', 'tortilla', 'tortillas'
  ],
  'Meat & Fish': [
    'chicken', 'pollo', 'beef', 'manzo', 'pork', 'maiale', 'bacon', 'pancetta', 'steak',
    'bistecca', 'mince', 'macinato', 'fish', 'pesce', 'salmon', 'salmone', 'tuna', 'tonno',
    'cod', 'merluzzo', 'prawn', 'prawns', 'gamberi', 'shrimp', 'gamberetti', 'ham', 'prosciutto',
    'sausage', 'sausages', 'salsiccia', 'salsicce', 'turkey', 'tacchino', 'lamb', 'agnello',
    'duck', 'anatra', 'meat', 'carne', 'seafood', 'frutti di mare', 'fillet', 'filetto'
  ],
  'Pantry Staples': [
    'pasta', 'spaghetti', 'penne', 'fusilli', 'rigatoni', 'rice', 'riso', 'flour', 'farina',
    'sugar', 'zucchero', 'salt', 'sale', 'oil', 'olio', 'olive oil', 'vinegar', 'aceto',
    'spice', 'spices', 'spezie', 'black pepper', 'pepe', 'yeast', 'lievito', 'oats', 'avena',
    'cereal', 'cereals', 'cornflakes', 'granola', 'muesli', 'noodles', 'couscous', 'quinoa',
    'stock', 'brodo', 'sauce', 'salsa', 'ketchup', 'mayo', 'mayonnaise', 'mustard', 'senape',
    'honey', 'miele', 'jam', 'marmellata', 'nutella', 'peanut butter', 'semolina', 'curry'
  ],
  'Canned Goods': [
    'can', 'canned', 'tin', 'tinned', 'scatola', 'barattolo', 'baked beans', 'fagioli',
    'chickpeas', 'ceci', 'passata', 'chopped tomatoes', 'polpa', 'pelati', 'sweetcorn',
    'mais', 'canned tuna', 'soup', 'zuppa', 'coconut milk', 'sardines', 'sardine', 'anchovies', 'alici'
  ],
  'Snacks & Sweets': [
    'biscuit', 'biscuits', 'biscotti', 'cookie', 'cookies', 'chocolate', 'cioccolato',
    'crisps', 'chips', 'patatine', 'nuts', 'noci', 'mandorle', 'almonds', 'peanuts',
    'arachidi', 'cashews', 'popcorn', 'candy', 'caramelle', 'snack', 'snacks', 'cracker',
    'crackers', 'pretzel', 'pretzels', 'wafer', 'wafers', 'barretta', 'dolce', 'cake'
  ],
  'Beverages': [
    'water', 'acqua', 'juice', 'succo', 'coffee', 'caffè', 'caffe', 'tea', 'tè', 'te',
    'soda', 'cola', 'beer', 'birra', 'wine', 'vino', 'drink', 'bevanda', 'cider', 'cidro',
    'lemonade', 'limonata', 'syrup', 'sciroppo', 'sparkling'
  ],
  'Frozen': [
    'frozen', 'surgelato', 'surgelati', 'ice cream', 'gelato', 'frozen peas', 'frozen pizza',
    'fish fingers', 'ghiaccio'
  ],
  'Household & Cleaning': [
    'detergent', 'detersivo', 'soap', 'sapone', 'bleach', 'candeggina', 'shampoo',
    'conditioner', 'bagnoschiuma', 'paper towel', 'carta igienica', 'toilet paper',
    'sponge', 'spugna', 'cleaner', 'clean', 'bin bags', 'sacchetti', 'napkins', 'tovaglioli',
    'foil', 'alluminio', 'pellicola', 'tooth paste', 'dentifricio'
  ],
  'Other': []
};

const PRIORITY_CATEGORIES: StandardCategory[] = [
  'Frozen',
  'Canned Goods',
  'Beverages',
  'Household & Cleaning',
  'Dairy & Eggs',
  'Bakery',
  'Meat & Fish',
  'Snacks & Sweets',
  'Produce',
  'Pantry Staples'
];

/**
 * Infer the best category from a product name using smart multilingual keyword matching.
 */
export function inferCategory(productName: string): StandardCategory {
  if (!productName || !productName.trim()) {
    return 'Other';
  }

  const normalized = productName.toLowerCase().trim();

  // Check Canned Goods first if specifically marked with tin/can
  if (/\b(canned|tinned|in can|tin of|lattina|barattolo)\b/i.test(normalized)) {
    return 'Canned Goods';
  }

  // Check categories with keyword lists in priority order
  for (const category of PRIORITY_CATEGORIES) {
    const keywords = CATEGORY_KEYWORDS[category];
    if (!keywords) continue;
    for (const kw of keywords) {
      // Word boundary or clean inclusion
      const regex = new RegExp(`(^|\\W)${kw}(\\W|$)`, 'i');
      if (regex.test(normalized)) {
        return category;
      }
    }
  }

  return 'Pantry Staples';
}
