import { getSetting } from '../db/settings.js';
import {
  getShoppingList,
  createShoppingItem,
  updateShoppingItem,
  addLowStockToShoppingList,
  restockShoppingItemToPantry
} from '../db/shoppingList.js';
import { getExpiringItems, getItems, getLowStockItems } from '../db/items.js';
import {
  sendTelegramMessageWithKeyboard,
  editTelegramMessageText,
  answerTelegramCallbackQuery,
  formatExpiryAlertMessage
} from './telegramBot.js';

let isPollingRunning = false;
let abortController: AbortController | null = null;
let lastUpdateId = 0;

export function isTelegramPollingActive(): boolean {
  return isPollingRunning;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildShoppingListMessage(): {
  text: string;
  keyboard: Array<Array<{ text: string; callback_data: string }>>;
} {
  const items = getShoppingList();
  const toBuy = items.filter(i => !i.is_checked);
  const bought = items.filter(i => i.is_checked);

  if (items.length === 0) {
    return {
      text: '🎉 <b>La tua lista della spesa è vuota!</b>\n\nPuoi aggiungere prodotti scrivendo:\n<code>/aggiungi Latte</code>\noppure cliccando su Auto-Aggiungi Scorte.',
      keyboard: [
        [{ text: '⚡️ Auto-Aggiungi Scorte Basse', callback_data: 'auto_low_stock' }]
      ]
    };
  }

  const lines: string[] = ['🛒 <b>Lista della Spesa</b>\n'];

  if (toBuy.length > 0) {
    lines.push('<b>Da Acquistare:</b>');
    toBuy.forEach((item, idx) => {
      lines.push(`${idx + 1}. <b>${escapeHtml(item.name)}</b> (${item.quantity} ${item.unit}) [${item.location || 'Dispensa'}]`);
    });
    lines.push('');
  }

  if (bought.length > 0) {
    lines.push('<b>Comprati:</b>');
    bought.forEach(item => {
      lines.push(`<s>• ${escapeHtml(item.name)}</s> ✓`);
    });
    lines.push('');
  }

  lines.push('<i>Tocca i pulsanti qui sotto per spuntare i prodotti mentre fai la spesa:</i>');

  const keyboard: Array<Array<{ text: string; callback_data: string }>> = [];

  // Buttons for items to buy (max 10 buttons to avoid huge keyboards)
  toBuy.slice(0, 10).forEach(item => {
    keyboard.push([
      {
        text: `✓ Spunta: ${item.name.slice(0, 20)}`,
        callback_data: `buy_${item.id}`
      }
    ]);
  });

  const actionRow: Array<{ text: string; callback_data: string }> = [
    { text: '⚡️ Auto-Aggiungi', callback_data: 'auto_low_stock' }
  ];

  if (bought.length > 0) {
    actionRow.push({ text: '🥫 Reintegra Tutti', callback_data: 'restock_all' });
  }

  keyboard.push(actionRow);

  return {
    text: lines.join('\n'),
    keyboard
  };
}

export async function handleTelegramUpdate(token: string, configuredChatId: string, update: any): Promise<void> {
  const normConfiguredChatId = String(configuredChatId).trim();

  // 1. Handle Inline Button Callback Queries
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat?.id || cq.from?.id || '').trim();

    if (chatId !== normConfiguredChatId) {
      await answerTelegramCallbackQuery(token, cq.id, 'Non autorizzato.');
      return;
    }

    const data: string = cq.data || '';
    const messageId: number = cq.message?.message_id;

    if (data.startsWith('buy_')) {
      const id = parseInt(data.replace('buy_', ''), 10);
      if (!isNaN(id)) {
        updateShoppingItem(id, { is_checked: 1 });
        await answerTelegramCallbackQuery(token, cq.id, 'Prodotto spuntato! ✓');
        if (messageId) {
          const fresh = buildShoppingListMessage();
          await editTelegramMessageText(token, chatId, messageId, fresh.text, fresh.keyboard);
        }
      }
      return;
    }

    if (data === 'auto_low_stock') {
      const res = addLowStockToShoppingList();
      const popupMsg = res.addedCount > 0
        ? `Aggiunti ${res.addedCount} prodotti sotto scorta!`
        : 'Nessun prodotto sotto scorta da aggiungere.';
      await answerTelegramCallbackQuery(token, cq.id, popupMsg);
      if (messageId) {
        const fresh = buildShoppingListMessage();
        await editTelegramMessageText(token, chatId, messageId, fresh.text, fresh.keyboard);
      }
      return;
    }

    if (data === 'restock_all') {
      const currentList = getShoppingList();
      const bought = currentList.filter(i => i.is_checked);
      for (const item of bought) {
        restockShoppingItemToPantry(item.id);
      }
      await answerTelegramCallbackQuery(token, cq.id, `Reintegrati ${bought.length} prodotti in dispensa!`);
      if (messageId) {
        const fresh = buildShoppingListMessage();
        await editTelegramMessageText(token, chatId, messageId, fresh.text, fresh.keyboard);
      }
      return;
    }

    await answerTelegramCallbackQuery(token, cq.id);
    return;
  }

  // 2. Handle Text Messages
  if (update.message && update.message.text) {
    const msg = update.message;
    const chatId = String(msg.chat.id).trim();

    // Security Gate
    if (chatId !== normConfiguredChatId) {
      await sendTelegramMessageWithKeyboard(
        token,
        chatId,
        '⛔️ <b>Accesso non autorizzato.</b>\nQuesto bot è collegato a un\'istanza privata di Pantry Hub.'
      );
      return;
    }

    const rawText = msg.text.trim();
    const command = rawText.split(' ')[0].toLowerCase();
    const args = rawText.slice(command.length).trim();

    if (command === '/start' || command === '/help') {
      const helpText = `🥫 <b>Pantry Hub Assistant</b>\n\nEcco i comandi a tua disposizione:\n\n` +
        `🛒 <b>/spesa</b> — Visualizza la lista della spesa con tasti interattivi\n` +
        `⏰ <b>/scadenze</b> — Mostra i prodotti in scadenza a breve\n` +
        `📦 <b>/dispensa</b> — Statistiche rapide della dispensa\n` +
        `➕ <b>/aggiungi &lt;nome&gt;</b> — Aggiunge un prodotto alla lista della spesa\n\n` +
        `<i>Esempio rapido: scrivi <code>/aggiungi Latte</code> per aggiungerlo subito!</i>`;
      await sendTelegramMessageWithKeyboard(token, chatId, helpText);
      return;
    }

    if (command === '/spesa') {
      const { text, keyboard } = buildShoppingListMessage();
      await sendTelegramMessageWithKeyboard(token, chatId, text, keyboard);
      return;
    }

    if (command === '/scadenze') {
      const expiring = getExpiringItems(3);
      if (expiring.length === 0) {
        await sendTelegramMessageWithKeyboard(
          token,
          chatId,
          '🟢 <b>Tutto sotto controllo!</b>\nNessun prodotto in scadenza nei prossimi 3 giorni.'
        );
      } else {
        const text = formatExpiryAlertMessage(expiring);
        await sendTelegramMessageWithKeyboard(token, chatId, text);
      }
      return;
    }

    if (command === '/dispensa') {
      const allItems = getItems();
      const lowStock = getLowStockItems();
      const totalCount = allItems.length;

      const frigoCount = allItems.filter(i => i.location === 'Frigo').length;
      const freezerCount = allItems.filter(i => i.location === 'Freezer').length;
      const cantinaCount = allItems.filter(i => i.location === 'Cantina').length;
      const dispensaCount = allItems.filter(i => !i.location || i.location === 'Dispensa').length;

      const text = `🥫 <b>Stato Dispensa Pantry Hub</b>\n\n` +
        `📦 Totale prodotti: <b>${totalCount}</b>\n` +
        `⚠️ Sotto scorta: <b>${lowStock.length}</b>\n\n` +
        `<b>Distribuzione:</b>\n` +
        `🧊 Frigo: ${frigoCount}\n` +
        `❄️ Freezer: ${freezerCount}\n` +
        `🚪 Dispensa: ${dispensaCount}\n` +
        `🍷 Cantina: ${cantinaCount}`;

      await sendTelegramMessageWithKeyboard(token, chatId, text);
      return;
    }

    if (command === '/aggiungi' || command === '/add') {
      if (!args) {
        await sendTelegramMessageWithKeyboard(
          token,
          chatId,
          '⚠️ Specifica il nome del prodotto.\n<i>Esempio:</i> <code>/aggiungi Caffè</code>'
        );
        return;
      }

      const created = createShoppingItem({
        name: args,
        quantity: 1,
        unit: 'pcs',
        location: 'Dispensa'
      });

      await sendTelegramMessageWithKeyboard(
        token,
        chatId,
        `✅ <b>${escapeHtml(created.name)}</b> aggiunto alla tua lista della spesa!`
      );
      return;
    }

    // Default response for unhandled text
    await sendTelegramMessageWithKeyboard(
      token,
      chatId,
      `Comando non riconosciuto: "<code>${escapeHtml(command)}</code>"\nDigita <b>/help</b> per la lista dei comandi disponibili.`
    );
  }
}

async function pollLoop(): Promise<void> {
  while (isPollingRunning) {
    const token = getSetting('telegram_bot_token') || process.env.TELEGRAM_BOT_TOKEN || '';
    const chatId = getSetting('telegram_chat_id') || process.env.TELEGRAM_CHAT_ID || '';
    const isEnabled = getSetting('telegram_enabled') === 'true' || process.env.TELEGRAM_ENABLED === 'true';

    if (!isEnabled || !token || !chatId) {
      // If disabled or misconfigured, wait 10s and check again
      await new Promise(r => setTimeout(r, 10000));
      continue;
    }

    try {
      abortController = new AbortController();
      const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${lastUpdateId}&timeout=20`;
      const res = await fetch(url, { signal: abortController.signal });

      if (!res.ok) {
        // Wait 5s before retrying
        await new Promise(r => setTimeout(r, 5000));
        continue;
      }

      const data = await res.json() as any;
      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          if (update.update_id >= lastUpdateId) {
            lastUpdateId = update.update_id + 1;
          }
          await handleTelegramUpdate(token, chatId, update).catch(err => {
            console.error('[Telegram Polling] Error handling update:', err);
          });
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        break;
      }
      // Brief pause on error to avoid hammering
      await new Promise(r => setTimeout(r, 5000));
    }
  }
}

export function startTelegramPolling(): void {
  if (isPollingRunning) return;
  isPollingRunning = true;
  pollLoop().catch(err => {
    console.error('[Telegram Polling] Polling loop failed:', err);
  });
  console.log('🤖 Telegram interactive polling engine started.');
}

export function stopTelegramPolling(): void {
  isPollingRunning = false;
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
}
