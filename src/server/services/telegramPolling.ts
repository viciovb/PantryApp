import { getSetting } from '../db/settings.js';
import {
  getShoppingList,
  createShoppingItem,
  updateShoppingItem,
  addLowStockToShoppingList,
  restockShoppingItemToPantry
} from '../db/shoppingList.js';
import {
  getExpiringItems,
  getItems,
  getLowStockItems,
  getItemById,
  updateItem,
  deleteItem,
  createItem
} from '../db/items.js';
import { calculateQuantityChange } from './unitConverter.js';
import { processPantryAiInput, AiInventoryResponse } from './pantryAiAssistant.js';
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

export async function downloadTelegramVoiceFile(token: string, fileId: string): Promise<Buffer> {
  const getFileUrl = `https://api.telegram.org/bot${token}/getFile?file_id=${fileId}`;
  const getFileRes = await fetch(getFileUrl);
  if (!getFileRes.ok) {
    throw new Error(`Failed to retrieve file info from Telegram API (${getFileRes.status})`);
  }

  const getFileData = (await getFileRes.json()) as any;
  const filePath = getFileData.result?.file_path;
  if (!filePath) {
    throw new Error('Telegram API returned empty file_path for voice note.');
  }

  const fileDownloadUrl = `https://api.telegram.org/file/bot${token}/${filePath}`;
  const downloadRes = await fetch(fileDownloadUrl);
  if (!downloadRes.ok) {
    throw new Error(`Failed to download voice file from Telegram (${downloadRes.status})`);
  }

  const arrayBuffer = await downloadRes.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function executeAiActions(
  token: string,
  chatId: string,
  aiResult: AiInventoryResponse
): Promise<void> {
  const inlineButtons: Array<Array<{ text: string; callback_data: string }>> = [];
  const actionLogs: string[] = [];

  for (const action of aiResult.actions) {
    if (action.action === 'consume') {
      const items = getItems();
      const target = (action.matched_item_id ? getItemById(action.matched_item_id) : null)
        || items.find(i => i.name.toLowerCase() === action.item_name.toLowerCase())
        || items.find(i => i.name.toLowerCase().includes(action.item_name.toLowerCase()));

      if (target) {
        const qtyToConsume = Math.abs(action.quantity ?? 1);
        const result = calculateQuantityChange(target.quantity, target.unit, -qtyToConsume, action.unit || undefined);

        if (result.isZeroOrNegative) {
          deleteItem(target.id);
          actionLogs.push(`🥫 <b>${escapeHtml(target.name)}</b> è terminato ed è stato rimosso dalla dispensa.`);
          inlineButtons.push([
            { text: `🛒 Aggiungi ${target.name} alla Spesa`, callback_data: `add_to_shopping_${target.name}` }
          ]);
        } else {
          updateItem(target.id, { quantity: result.newQuantity });
          actionLogs.push(`📉 <b>${escapeHtml(target.name)}</b>: scalati ${qtyToConsume} ${action.unit || target.unit}. Rimasti: <b>${result.newQuantity} ${result.newUnit}</b>.`);
        }
      } else {
        actionLogs.push(`⚠️ Prodotto "<b>${escapeHtml(action.item_name)}</b>" non trovato in dispensa.`);
        inlineButtons.push([
          { text: `🛒 Aggiungi ${action.item_name} alla Spesa`, callback_data: `add_to_shopping_${action.item_name}` }
        ]);
      }
    } else if (action.action === 'add') {
      const items = getItems();
      const existing = items.find(
        i => i.name.toLowerCase() === action.item_name.toLowerCase() && i.location === (action.location || 'Dispensa')
      );

      const qtyToAdd = Math.abs(action.quantity ?? 1);
      if (existing) {
        const result = calculateQuantityChange(existing.quantity, existing.unit, qtyToAdd, action.unit || undefined);
        updateItem(existing.id, { quantity: result.newQuantity });
        actionLogs.push(`📈 <b>${escapeHtml(existing.name)}</b>: aggiunti ${qtyToAdd} ${action.unit || existing.unit}. Totale: <b>${result.newQuantity} ${result.newUnit}</b>.`);
      } else {
        createItem({
          name: action.item_name,
          quantity: qtyToAdd,
          unit: action.unit || 'pcs',
          location: action.location || 'Dispensa',
          expiry_date: action.expiry_date || null
        });
        actionLogs.push(`✅ Aggiunto <b>${escapeHtml(action.item_name)}</b> (${qtyToAdd} ${action.unit || 'pcs'}) in [${action.location || 'Dispensa'}].`);
      }
    } else if (action.action === 'delete') {
      const items = getItems();
      const target = (action.matched_item_id ? getItemById(action.matched_item_id) : null)
        || items.find(i => i.name.toLowerCase().includes(action.item_name.toLowerCase()));
      if (target) {
        deleteItem(target.id);
        actionLogs.push(`🗑 <b>${escapeHtml(target.name)}</b> rimosso dalla dispensa.`);
      }
    } else if (action.action === 'update') {
      if (action.matched_item_id) {
        updateItem(action.matched_item_id, {
          location: action.location || undefined,
          expiry_date: action.expiry_date || undefined
        });
        actionLogs.push(`✏️ Aggiornato <b>${escapeHtml(action.item_name)}</b>.`);
      }
    } else if (action.action === 'shopping') {
      createShoppingItem({
        name: action.item_name,
        quantity: action.quantity || 1,
        unit: action.unit || 'pcs',
        location: action.location || 'Dispensa'
      });
      actionLogs.push(`🛒 Aggiunto <b>${escapeHtml(action.item_name)}</b> alla lista della spesa.`);
    } else if (action.action === 'query') {
      if (action.query_response) {
        actionLogs.push(`ℹ️ ${escapeHtml(action.query_response)}`);
      }
    }
  }

  const finalMessage = actionLogs.length > 0
    ? `${actionLogs.join('\n\n')}\n\n<i>${escapeHtml(aiResult.reply_text)}</i>`
    : escapeHtml(aiResult.reply_text);

  await sendTelegramMessageWithKeyboard(
    token,
    chatId,
    finalMessage,
    inlineButtons.length > 0 ? inlineButtons : undefined
  );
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

    if (data.startsWith('add_to_shopping_')) {
      const itemName = data.replace('add_to_shopping_', '').trim();
      if (itemName) {
        createShoppingItem({
          name: itemName,
          quantity: 1,
          unit: 'pcs',
          location: 'Dispensa'
        });
        await answerTelegramCallbackQuery(token, cq.id, `Aggiunto alla lista della spesa! 🛒`);
      }
      return;
    }

    await answerTelegramCallbackQuery(token, cq.id);
    return;
  }

  // 2. Handle Voice Notes
  if (update.message && update.message.voice) {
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

    try {
      const audioBuffer = await downloadTelegramVoiceFile(token, msg.voice.file_id);
      const aiResult = await processPantryAiInput({
        audioBuffer,
        mimeType: msg.voice.mime_type || 'audio/ogg'
      });
      await executeAiActions(token, chatId, aiResult);
    } catch (err: any) {
      console.error('[Telegram Voice] Error processing voice note:', err);
      await sendTelegramMessageWithKeyboard(
        token,
        chatId,
        `⚠️ <b>Non sono riuscito a elaborare il messaggio vocale:</b>\n<i>${escapeHtml(err.message || 'Errore imprevisto')}</i>`
      );
    }
    return;
  }

  // 3. Handle Text Messages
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

    // If message is natural language (not starting with /), process with AI assistant
    if (!rawText.startsWith('/')) {
      try {
        const aiResult = await processPantryAiInput({ text: rawText });
        await executeAiActions(token, chatId, aiResult);
      } catch (err: any) {
        console.error('[Telegram AI Text] Error processing text:', err);
        await sendTelegramMessageWithKeyboard(
          token,
          chatId,
          `⚠️ <b>Non sono riuscito a elaborare la richiesta:</b>\n<i>${escapeHtml(err.message || 'Errore imprevisto')}</i>`
        );
      }
      return;
    }

    const command = rawText.split(' ')[0].toLowerCase();
    const args = rawText.slice(command.length).trim();

    if (command === '/start' || command === '/help') {
      const helpText = `🥫 <b>Pantry Hub Assistant</b>\n\nEcco i comandi e le funzionalità a tua disposizione:\n\n` +
        `🎙 <b>Messaggi Vocali & Testo Libero</b> — Puoi inviare vocali o scrivere liberamente (es. <i>"Ho usato 100g di farina"</i>, <i>"Aggiungi 3 mozzarelle in frigo scadenza venerdì"</i>, <i>"Cosa c'è in frigo?"</i>)\n\n` +
        `🛒 <b>/spesa</b> — Visualizza la lista della spesa con tasti interattivi\n` +
        `⏰ <b>/scadenze</b> — Mostra i prodotti in scadenza a breve\n` +
        `📦 <b>/dispensa</b> — Statistiche rapide della dispensa\n` +
        `➕ <b>/aggiungi &lt;nome&gt;</b> — Aggiunge rapidamente un prodotto alla lista della spesa`;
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

    // Default response for unhandled command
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
