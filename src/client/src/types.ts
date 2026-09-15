export interface PantryItem {
  id: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  location: string | null;
  image_url: string | null;
  quantity: number;
  unit: string;
  expiry_date: string | null;
  low_stock_threshold: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CreateItemInput = Omit<PantryItem, 'id' | 'created_at' | 'updated_at'>;

export const STANDARD_LOCATIONS = [
  { id: 'Dispensa', label: 'Pantry', icon: '🚪' },
  { id: 'Frigo', label: 'Fridge', icon: '🧊' },
  { id: 'Freezer', label: 'Freezer', icon: '❄️' },
  { id: 'Cantina', label: 'Cellar', icon: '🍷' }
] as const;

export const LOCATION_LABELS: Record<string, string> = {
  Dispensa: 'Pantry',
  Frigo: 'Fridge',
  Freezer: 'Freezer',
  Cantina: 'Cellar',
  Pantry: 'Pantry',
  Fridge: 'Fridge',
  Cellar: 'Cellar'
};

export const getLocationLabel = (loc: string | null | undefined): string => {
  if (!loc) return '';
  return LOCATION_LABELS[loc] || loc;
};

export const LOCATION_ICONS: Record<string, string> = {
  Dispensa: '🚪',
  Frigo: '🧊',
  Freezer: '❄️',
  Cantina: '🍷',
  Pantry: '🚪',
  Fridge: '🧊',
  Cellar: '🍷'
};

export interface ShoppingItem {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  category: string | null;
  location: string | null;
  notes: string | null;
  is_checked: boolean | number;
  created_at: string;
  updated_at: string;
}

export interface CreateShoppingItemInput {
  name: string;
  quantity?: number;
  unit?: string;
  category?: string | null;
  location?: string | null;
  notes?: string | null;
  is_checked?: boolean | number;
}

export interface WasteLog {
  id: number;
  item_id: number | null;
  name: string;
  category: string | null;
  location: string | null;
  quantity: number;
  unit: string;
  action: 'consumed' | 'wasted';
  reason: string | null;
  logged_at: string;
}

export interface CreateWasteLogInput {
  item_id?: number | null;
  name: string;
  category?: string | null;
  location?: string | null;
  quantity?: number;
  unit?: string;
  action: 'consumed' | 'wasted';
  reason?: string | null;
}

export interface WasteStats {
  totalLogged: number;
  consumedCount: number;
  wastedCount: number;
  wasteRate: number;
  savedRate: number;
  reasonsBreakdown: Array<{ reason: string; count: number }>;
  categoriesBreakdown: Array<{ category: string; count: number }>;
  recentLogs: WasteLog[];
}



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

export interface RecognizedProductResult {
  name: string;
  brand: string | null;
  category: string | null;
  suggested_quantity: number;
  suggested_unit: string;
  expiry_date: string | null;
}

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

export interface AppSettings {
  default_low_stock_threshold?: string;
  gemini_api_key?: string;
  openai_api_key?: string;
  ai_provider?: 'gemini' | 'openai';
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  telegram_enabled?: string;
  telegram_alert_days?: string;
  telegram_last_alert_at?: string;
  alexa_api_key?: string;
  alexa_enabled?: string;
  track_quantities?: string;
  [key: string]: string | undefined;
}

export interface User {
  id: number;
  username: string;
  displayName: string;
  email?: string | null;
  role: 'admin' | 'member';
  mfaEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthStatusResponse {
  setupNeeded: boolean;
  user: User | null;
}

export interface LoginResponse {
  mfaRequired: boolean;
  challengeToken?: string;
  token?: string;
  user?: User;
}

export interface MfaSetupResponse {
  secret: string;
  qrCodeDataUrl: string;
  otpauthUrl: string;
}

export interface VerifyResetTokenResponse {
  valid: boolean;
  username?: string;
  email?: string;
  mfaRequired?: boolean;
  error?: string;
}

export interface ExtractedReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  location: string;
  selected: boolean;
}

export interface ReceiptScanResult {
  store?: string | null;
  date?: string | null;
  items: Array<{
    name: string;
    quantity: number;
    unit: string;
    category: string;
    location: string;
  }>;
}


