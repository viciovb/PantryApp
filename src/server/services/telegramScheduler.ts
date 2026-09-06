import { checkAndSendExpiryAlerts } from './telegramBot.js';
import { getSetting } from '../db/settings.js';
import { startTelegramPolling, stopTelegramPolling } from './telegramPolling.js';

let intervalId: NodeJS.Timeout | null = null;

export function shouldSendDailyAlert(lastAlertAt: string | null, currentHour = new Date().getHours()): boolean {
  // We prefer sending morning alerts between 08:00 and 22:00
  if (currentHour < 8 || currentHour > 22) {
    return false;
  }

  if (!lastAlertAt) {
    return true;
  }

  const lastAlertDate = new Date(lastAlertAt).toISOString().split('T')[0];
  const today = new Date().toISOString().split('T')[0];

  return lastAlertDate !== today;
}

export function runSchedulerTick(): void {
  const isEnabled = getSetting('telegram_enabled') === 'true' || process.env.TELEGRAM_ENABLED === 'true';
  if (!isEnabled) {
    return;
  }

  const lastAlertAt = getSetting('telegram_last_alert_at');
  if (shouldSendDailyAlert(lastAlertAt)) {
    checkAndSendExpiryAlerts()
      .then(res => {
        if (res.sent) {
          console.log(`[Telegram Scheduler] Alert sent for ${res.count} expiring items.`);
        }
      })
      .catch(err => {
        console.error('[Telegram Scheduler] Error running expiry alert check:', err);
      });
  }
}

export function restartTelegramServices(): void {
  stopTelegramPolling();
  const isEnabled = getSetting('telegram_enabled') === 'true' || process.env.TELEGRAM_ENABLED === 'true';
  const token = getSetting('telegram_bot_token') || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = getSetting('telegram_chat_id') || process.env.TELEGRAM_CHAT_ID;

  if (isEnabled && token && chatId) {
    startTelegramPolling();
  }
}

export function startTelegramScheduler(intervalMs = 30 * 60 * 1000): void {
  // Start interactive polling if credentials present
  restartTelegramServices();

  if (intervalId) return;

  // Run initial check after 10 seconds to avoid blocking boot
  setTimeout(() => {
    runSchedulerTick();
  }, 10_000);

  intervalId = setInterval(runSchedulerTick, intervalMs);
}

export function stopTelegramScheduler(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  stopTelegramPolling();
}
