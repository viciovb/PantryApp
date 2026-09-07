import {
  PantryItem,
  CreateItemInput,
  ProductLookupResult,
  RecognizedProductResult,
  SuggestedRecipeResult,
  AppSettings,
  ShoppingItem,
  CreateShoppingItemInput,
  WasteLog,
  CreateWasteLogInput,
  WasteStats,
  User,
  AuthStatusResponse,
  LoginResponse,
  MfaSetupResponse,
  VerifyResetTokenResponse,
  ReceiptScanResult
} from './types.js';

const API_BASE = '/api';
const TOKEN_KEY = 'pantry_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = getStoredToken();
  const headers = new Headers(init?.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...init,
    headers
  });

  if (res.status === 401 && !url.includes('/api/auth/login') && !url.includes('/api/auth/verify-mfa')) {
    setStoredToken(null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pantry:unauthorized'));
    }
  }

  return res;
}

// --- Auth API ---

export async function getAuthStatus(): Promise<AuthStatusResponse> {
  const res = await apiFetch(`${API_BASE}/auth/status`);
  if (!res.ok) throw new Error('Error fetching authentication status');
  return res.json();
}

export async function setupInitial(
  primaryUser: { username: string; displayName?: string; email?: string; password: string },
  secondaryUser?: { username: string; displayName?: string; email?: string; password: string }
): Promise<{ success: boolean; token: string; user: User }> {
  const res = await apiFetch(`${API_BASE}/auth/setup-initial`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ primaryUser, secondaryUser })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error during initial setup');
  if (data.token) {
    setStoredToken(data.token);
  }
  return data;
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const res = await apiFetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Invalid credentials');
  if (data.token) {
    setStoredToken(data.token);
  }
  return data;
}

export async function verifyMfa(
  challengeToken: string,
  code: string
): Promise<{ success: boolean; token: string; user: User }> {
  const res = await apiFetch(`${API_BASE}/auth/verify-mfa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeToken, code })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Invalid TOTP verification code');
  if (data.token) {
    setStoredToken(data.token);
  }
  return data;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch(`${API_BASE}/auth/logout`, { method: 'POST' });
  } finally {
    setStoredToken(null);
  }
}

export async function getMfaSetup(): Promise<MfaSetupResponse> {
  const res = await apiFetch(`${API_BASE}/auth/mfa/setup`);
  if (!res.ok) throw new Error('Error retrieving MFA setup');
  return res.json();
}

export async function enableMfa(secret: string, code: string): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/auth/mfa/enable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, code })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Incorrect MFA verification code');
  return data;
}

export async function disableMfa(password: string): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/auth/mfa/disable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Incorrect password');
  return data;
}

export async function getUsers(): Promise<User[]> {
  const res = await apiFetch(`${API_BASE}/auth/users`);
  if (!res.ok) throw new Error('Error fetching users');
  return res.json();
}

export async function addUser(userData: {
  username: string;
  displayName?: string;
  email?: string;
  role?: 'admin' | 'member';
  password: string;
}): Promise<{ success: boolean; user: User }> {
  const res = await apiFetch(`${API_BASE}/auth/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error creating user');
  return data;
}

export async function deleteUser(id: number): Promise<{ success: boolean; id: number }> {
  const res = await apiFetch(`${API_BASE}/auth/users/${id}`, {
    method: 'DELETE'
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete user');
  return data;
}

export async function requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
  const res = await apiFetch(`${API_BASE}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error requesting password reset');
  return data;
}

export async function verifyResetToken(token: string): Promise<VerifyResetTokenResponse> {
  const res = await apiFetch(`${API_BASE}/auth/verify-reset-token?token=${encodeURIComponent(token)}`);
  const data = await res.json();
  if (!res.ok) {
    return { valid: false, error: data.error || 'Invalid or expired reset token' };
  }
  return data;
}

export async function submitPasswordReset(payload: {
  token: string;
  newPassword: string;
  mfaCode?: string;
}): Promise<{ success: boolean; message: string }> {
  const res = await apiFetch(`${API_BASE}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error resetting password');
  return data;
}

// --- Pantry Items API ---

export async function fetchItems(filter?: 'expiring' | 'low_stock', search?: string): Promise<PantryItem[]> {
  const params = new URLSearchParams();
  if (filter) params.append('filter', filter);
  if (search) params.append('search', search);

  const url = `${API_BASE}/items${params.toString() ? `?${params.toString()}` : ''}`;
  const res = await apiFetch(url);
  if (!res.ok) throw new Error('Failed to fetch items');
  return res.json();
}

export async function createItem(item: Partial<CreateItemInput> & { name: string }): Promise<PantryItem> {
  const res = await apiFetch(`${API_BASE}/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  if (!res.ok) throw new Error('Failed to create item');
  return res.json();
}

export async function createItemsBatch(items: Partial<CreateItemInput>[]): Promise<PantryItem[]> {
  const res = await apiFetch(`${API_BASE}/items/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to create items in batch' }));
    throw new Error(err.message || err.error || 'Failed to create items in batch');
  }
  const data = await res.json();
  return data.items;
}


export async function updateItem(id: number, item: Partial<CreateItemInput>): Promise<PantryItem> {
  const res = await apiFetch(`${API_BASE}/items/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  if (!res.ok) throw new Error('Failed to update item');
  return res.json();
}

export async function deleteItem(id: number): Promise<void> {
  const res = await apiFetch(`${API_BASE}/items/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete item');
}

export async function lookupBarcode(barcode: string): Promise<ProductLookupResult> {
  const res = await apiFetch(`${API_BASE}/products/lookup/${encodeURIComponent(barcode)}`);
  if (!res.ok) throw new Error('Failed to lookup barcode');
  return res.json();
}

export async function identifyProductFromImage(
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<RecognizedProductResult> {
  const res = await apiFetch(`${API_BASE}/products/identify-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageBase64, mimeType })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to identify product from image' }));
    throw new Error(err.message || err.error || 'Failed to identify product from image');
  }
  const data = await res.json();
  return data.product;
}

export async function scanReceiptImage(
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<ReceiptScanResult> {
  const res = await apiFetch(`${API_BASE}/products/scan-receipt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageBase64, mimeType })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to scan receipt image' }));
    throw new Error(err.message || err.error || 'Failed to scan receipt image');
  }
  const data = await res.json();
  return {
    store: data.store,
    date: data.date,
    items: data.items || []
  };
}


export async function fetchRecipeSuggestions(ingredientIds?: number[]): Promise<SuggestedRecipeResult> {
  const res = await apiFetch(`${API_BASE}/recipes/suggest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ingredient_ids: ingredientIds })
  });
  if (!res.ok) throw new Error('Failed to fetch recipes');
  return res.json();
}

export async function fetchSettings(): Promise<AppSettings> {
  const res = await apiFetch(`${API_BASE}/settings`);
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

export async function updateSettings(settings: AppSettings): Promise<AppSettings> {
  const res = await apiFetch(`${API_BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
  if (!res.ok) throw new Error('Failed to update settings');
  return res.json();
}

export async function regenerateAlexaKey(): Promise<{ alexa_api_key: string }> {
  const res = await apiFetch(`${API_BASE}/settings/regenerate-alexa-key`, {
    method: 'POST'
  });
  if (!res.ok) throw new Error('Failed to regenerate Alexa API key');
  return res.json();
}

export async function exportBackup(): Promise<any> {
  const res = await apiFetch(`${API_BASE}/backup/export`);
  if (!res.ok) throw new Error('Failed to export backup');
  return res.json();
}

export async function importBackup(backup: any, mode: 'replace' | 'merge'): Promise<any> {
  const res = await apiFetch(`${API_BASE}/backup/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ backup, mode })
  });
  if (!res.ok) throw new Error('Failed to import backup');
  return res.json();
}

// Shopping List API
export async function fetchShoppingList(): Promise<ShoppingItem[]> {
  const res = await apiFetch(`${API_BASE}/shopping-list`);
  if (!res.ok) throw new Error('Failed to fetch shopping list');
  return res.json();
}

export async function createShoppingItem(item: CreateShoppingItemInput): Promise<ShoppingItem> {
  const res = await apiFetch(`${API_BASE}/shopping-list`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  if (!res.ok) throw new Error('Failed to create shopping item');
  return res.json();
}

export async function updateShoppingItem(id: number, item: Partial<CreateShoppingItemInput>): Promise<ShoppingItem> {
  const res = await apiFetch(`${API_BASE}/shopping-list/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  if (!res.ok) throw new Error('Failed to update shopping item');
  return res.json();
}

export async function deleteShoppingItem(id: number): Promise<void> {
  const res = await apiFetch(`${API_BASE}/shopping-list/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete shopping item');
}

export async function clearCompletedShoppingItems(): Promise<{ success: boolean; deletedCount: number }> {
  const res = await apiFetch(`${API_BASE}/shopping-list/completed`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to clear completed items');
  return res.json();
}

export async function autoGenerateShoppingList(): Promise<{ addedCount: number; itemsAdded: ShoppingItem[] }> {
  const res = await apiFetch(`${API_BASE}/shopping-list/auto-generate`, {
    method: 'POST'
  });
  if (!res.ok) throw new Error('Failed to auto-generate shopping list');
  return res.json();
}

export async function restockShoppingItemToPantry(id: number): Promise<{ success: boolean; pantryItem: PantryItem; shoppingItem: ShoppingItem }> {
  const res = await apiFetch(`${API_BASE}/shopping-list/${id}/restock`, {
    method: 'POST'
  });
  if (!res.ok) throw new Error('Failed to restock item to pantry');
  return res.json();
}

export async function getTelegramStatus(): Promise<{
  enabled: boolean;
  hasToken: boolean;
  hasChatId: boolean;
  alertDays: number;
  lastAlertAt: string | null;
  pollingActive: boolean;
}> {
  const res = await apiFetch(`${API_BASE}/telegram/status`);
  if (!res.ok) throw new Error('Failed to fetch Telegram status');
  return res.json();
}

export async function testTelegram(token?: string, chatId?: string): Promise<{ success: boolean; message: string }> {
  const res = await apiFetch(`${API_BASE}/telegram/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, chatId })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to send Telegram test message');
  }
  return data;
}

export async function triggerTelegramAlerts(
  token?: string,
  chatId?: string,
  daysAhead?: number
): Promise<{ sent: boolean; message: string; count: number }> {
  const res = await apiFetch(`${API_BASE}/telegram/send-alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, chatId, daysAhead })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to send Telegram expiry alerts');
  }
  return data;
}

export async function logWaste(input: CreateWasteLogInput): Promise<WasteLog> {
  const res = await apiFetch(`${API_BASE}/waste`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input)
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to log consumption/waste');
  }
  return res.json();
}

export async function getWasteLogs(options?: { limit?: number; action?: 'consumed' | 'wasted' }): Promise<WasteLog[]> {
  const params = new URLSearchParams();
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.action) params.append('action', options.action);

  const url = `${API_BASE}/waste${params.toString() ? `?${params.toString()}` : ''}`;
  const res = await apiFetch(url);
  if (!res.ok) throw new Error('Failed to fetch waste logs');
  return res.json();
}

export async function getWasteStats(): Promise<WasteStats> {
  const res = await apiFetch(`${API_BASE}/waste/stats`);
  if (!res.ok) throw new Error('Failed to fetch waste statistics');
  return res.json();
}

export async function updateWasteLog(id: number, input: Partial<CreateWasteLogInput>): Promise<WasteLog> {
  const res = await apiFetch(`${API_BASE}/waste/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input)
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to update waste log');
  }
  return res.json();
}

export async function deleteWasteLog(id: number): Promise<{ success: boolean; id: number }> {
  const res = await apiFetch(`${API_BASE}/waste/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to delete waste log');
  }
  return res.json();
}

export async function testSmtpEmail(to: string): Promise<{ success: boolean; messageId?: string }> {
  const res = await apiFetch(`${API_BASE}/settings/test-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to send test email');
  }
  return data;
}

