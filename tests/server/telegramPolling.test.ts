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

  it('handles natural language text message to consume pantry items with unit conversion', async () => {
    const { createItem, getItemById } = await import('../../src/server/db/items.js');
    const pantryAi = await import('../../src/server/services/pantryAiAssistant.js');

    const flour = createItem({
      name: 'Farina 00',
      quantity: 500,
      unit: 'g',
      location: 'Dispensa'
    });

    vi.spyOn(pantryAi, 'processPantryAiInput').mockResolvedValue({
      actions: [
        {
          action: 'consume',
          item_name: 'Farina 00',
          matched_item_id: flour.id,
          quantity: 100,
          unit: 'g'
        }
      ],
      reply_text: 'Ho scalato 100g di Farina 00. Ne rimangono 400g.'
    });

    const update = {
      update_id: 104,
      message: {
        message_id: 4,
        chat: { id: authorizedChatId },
        text: 'Ho usato 100g di farina per la pizza'
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    const updated = getItemById(flour.id);
    expect(updated?.quantity).toBe(400);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/sendMessage'),
      expect.objectContaining({
        body: expect.stringContaining('100g')
      })
    );
  });

  it('deletes item and sends shopping list button when quantity reaches zero', async () => {
    const { createItem, getItemById } = await import('../../src/server/db/items.js');
    const pantryAi = await import('../../src/server/services/pantryAiAssistant.js');

    const rice = createItem({
      name: 'Riso Basmati',
      quantity: 100,
      unit: 'g',
      location: 'Dispensa'
    });

    vi.spyOn(pantryAi, 'processPantryAiInput').mockResolvedValue({
      actions: [
        {
          action: 'consume',
          item_name: 'Riso Basmati',
          matched_item_id: rice.id,
          quantity: 100,
          unit: 'g'
        }
      ],
      reply_text: 'Hai terminato Riso Basmati. Prodotto rimosso dalla dispensa.'
    });

    const update = {
      update_id: 105,
      message: {
        message_id: 5,
        chat: { id: authorizedChatId },
        text: 'Ho finito il riso'
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    // Item should be deleted
    expect(getItemById(rice.id)).toBeNull();

    // Inline button to add to shopping list should be sent
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/sendMessage'),
      expect.objectContaining({
        body: expect.stringContaining('add_to_shopping_')
      })
    );
  });

  it('handles add_to_shopping_ callback query to add product to shopping list', async () => {
    const update = {
      update_id: 106,
      callback_query: {
        id: 'cq_restock_1',
        data: 'add_to_shopping_Riso Basmati',
        from: { id: authorizedChatId },
        message: {
          message_id: 60,
          chat: { id: authorizedChatId }
        }
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    const shopping = getShoppingList();
    const found = shopping.find(i => i.name === 'Riso Basmati');
    expect(found).toBeDefined();

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/answerCallbackQuery'),
      expect.objectContaining({
        body: expect.stringContaining('Aggiunto alla lista della spesa')
      })
    );
  });

  it('handles Telegram voice notes by downloading audio and invoking AI assistant', async () => {
    const pantryAi = await import('../../src/server/services/pantryAiAssistant.js');
    const { getItems } = await import('../../src/server/db/items.js');

    // Mock getFile and audio download
    global.fetch = vi.fn().mockImplementation(async (url: any) => {
      const urlStr = String(url);
      if (urlStr.includes('/getFile')) {
        return {
          ok: true,
          json: async () => ({ ok: true, result: { file_path: 'voice/file_123.oga' } })
        } as any;
      }
      if (urlStr.includes('/file/bot') && urlStr.includes('file_123.oga')) {
        return {
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(64)
        } as any;
      }
      return {
        ok: true,
        json: async () => ({ ok: true, result: { message_id: 70 } })
      } as any;
    });

    const aiSpy = vi.spyOn(pantryAi, 'processPantryAiInput').mockResolvedValue({
      actions: [
        {
          action: 'add',
          item_name: 'Yogurt Greco',
          quantity: 2,
          unit: 'pcs',
          location: 'Frigo',
          expiry_date: '2026-09-30'
        }
      ],
      reply_text: 'Aggiunti 2 Yogurt Greco in frigo.'
    });

    const update = {
      update_id: 107,
      message: {
        message_id: 7,
        chat: { id: authorizedChatId },
        voice: {
          file_id: 'voice_file_abc123',
          mime_type: 'audio/ogg',
          duration: 3
        }
      }
    };

    await handleTelegramUpdate(mockToken, authorizedChatId, update);

    expect(aiSpy).toHaveBeenCalled();
    const items = getItems();
    const yogurt = items.find(i => i.name === 'Yogurt Greco');
    expect(yogurt).toBeDefined();
    expect(yogurt?.quantity).toBe(2);
    expect(yogurt?.location).toBe('Frigo');
  });
});
