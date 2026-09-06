import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createShoppingItem, getShoppingList, getShoppingItemById } from '../../src/server/db/shoppingList.js';
import {
  handleTelegramUpdate,
  buildShoppingListMessage,
  isTelegramPollingActive,
  startTelegramPolling,
  stopTelegramPolling
} from '../../src/server/services/telegramPolling.js';

describe('Interactive Telegram Bot (Long Polling)', () => {
  const originalFetch = global.fetch;
  const mockToken = '123456:TEST_TOKEN';
  const authorizedChatId = '987654321';

  beforeEach(() => {
    getDatabase(':memory:');
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 42 } })
    });
  });

  afterEach(() => {
    stopTelegramPolling();
    closeDatabase();
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('buildShoppingListMessage generates formatted text and inline keyboard', () => {
    createShoppingItem({ name: 'Fresh Milk', quantity: 1, unit: 'l', location: 'Frigo' });
    createShoppingItem({ name: 'Spaghetti', quantity: 2, unit: 'packs', is_checked: 1 });

    const result = buildShoppingListMessage();
    expect(result.text).toContain('Lista della Spesa');
    expect(result.text).toContain('Fresh Milk');
    expect(result.text).toContain('Spaghetti');

    // Should have button to buy Fresh Milk
    const hasBuyButton = result.keyboard.some(row =>
      row.some(btn => btn.text.includes('Fresh Milk') && btn.callback_data.startsWith('buy_'))
    );
    expect(hasBuyButton).toBe(true);
  });

  it('handles /spesa command and sends shopping list message', async () => {
    createShoppingItem({ name: 'Apples', quantity: 4, unit: 'pcs' });

    const update = {
      update_id: 100,
      message: {
        message_id: 1,
        chat: { id: authorizedChatId },
        text: '/spesa'
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/sendMessage'),
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('Apples')
      })
    );
  });

  it('handles /aggiungi command and adds new item to shopping list in DB', async () => {
    const update = {
      update_id: 101,
      message: {
        message_id: 2,
        chat: { id: authorizedChatId },
        text: '/aggiungi Mozzarella di Bufala'
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    const shopping = getShoppingList();
    expect(shopping.length).toBe(1);
    expect(shopping[0].name).toBe('Mozzarella di Bufala');

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/sendMessage'),
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('Mozzarella di Bufala')
      })
    );
  });

  it('handles callback query buy_<id> to mark item as purchased', async () => {
    const item = createShoppingItem({ name: 'Butter', quantity: 1, unit: 'pcs' });
    expect(item.is_checked).toBe(0);

    const update = {
      update_id: 102,
      callback_query: {
        id: 'cq_999',
        data: `buy_${item.id}`,
        from: { id: authorizedChatId },
        message: {
          message_id: 50,
          chat: { id: authorizedChatId }
        }
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    // Item should now be checked in DB
    const updated = getShoppingItemById(item.id);
    expect(updated?.is_checked).toBe(1);

    // Should answer callback query and edit message text
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/answerCallbackQuery'),
      expect.anything()
    );
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/editMessageText'),
      expect.anything()
    );
  });

  it('blocks unauthorized chat_id and sends security warning', async () => {
    const maliciousUpdate = {
      update_id: 103,
      message: {
        message_id: 3,
        chat: { id: '999999999' }, // wrong chat ID
        text: '/spesa'
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, maliciousUpdate);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/sendMessage'),
      expect.objectContaining({
        body: expect.stringContaining('Accesso non autorizzato')
      })
    );
  });

  it('starts and stops polling lifecycle', () => {
    expect(isTelegramPollingActive()).toBe(false);
    startTelegramPolling();
    expect(isTelegramPollingActive()).toBe(true);
    stopTelegramPolling();
    expect(isTelegramPollingActive()).toBe(false);
  });
});
