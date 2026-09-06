import React, { useState, useEffect } from 'react';
import {
  Settings,
  Download,
  Upload,
  Key,
  Shield,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  Bell,
  BellRing,
  Send,
  HelpCircle
} from 'lucide-react';
import { AppSettings } from '../types.js';
import { exportBackup, importBackup, testTelegram, triggerTelegramAlerts } from '../api.js';

interface SettingsViewProps {
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => Promise<void> | void;
  onRestoreComplete: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onRestoreComplete
}) => {
  const [defaultThreshold, setDefaultThreshold] = useState('1');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  // Telegram Alert States
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [telegramAlertDays, setTelegramAlertDays] = useState('3');
  const [showTelegramToken, setShowTelegramToken] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [triggeringAlerts, setTriggeringAlerts] = useState(false);
  const [telegramFeedback, setTelegramFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Backup & Restore states
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('replace');
  const [restoreMessage, setRestoreMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (settings) {
      setDefaultThreshold(settings.default_low_stock_threshold || '1');
      setGeminiApiKey(settings.gemini_api_key || '');
      setTelegramEnabled(settings.telegram_enabled === 'true');
      setTelegramToken(settings.telegram_bot_token || '');
      setTelegramChatId(settings.telegram_chat_id || '');
      setTelegramAlertDays(settings.telegram_alert_days || '3');
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await onSaveSettings({
        default_low_stock_threshold: defaultThreshold,
        gemini_api_key: geminiApiKey.trim(),
        telegram_enabled: telegramEnabled ? 'true' : 'false',
        telegram_bot_token: telegramToken.trim(),
        telegram_chat_id: telegramChatId.trim(),
        telegram_alert_days: telegramAlertDays
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    try {
      setTestingTelegram(true);
      setTelegramFeedback(null);
      const res = await testTelegram(telegramToken.trim(), telegramChatId.trim());
      setTelegramFeedback({ type: 'success', text: res.message || 'Messaggio di prova inviato con successo!' });
    } catch (err: any) {
      setTelegramFeedback({ type: 'error', text: err.message || 'Invio del messaggio di test fallito.' });
    } finally {
      setTestingTelegram(false);
    }
  };

  const handleTriggerAlertsNow = async () => {
    try {
      setTriggeringAlerts(true);
      setTelegramFeedback(null);
      const res = await triggerTelegramAlerts(
        telegramToken.trim(),
        telegramChatId.trim(),
        parseInt(telegramAlertDays, 10)
      );
      setTelegramFeedback({
        type: 'success',
        text: res.sent
          ? `Avviso inviato a Telegram per ${res.count} prodotto/i!`
          : `Nessun avviso inviato: ${res.message}`
      });
    } catch (err: any) {
      setTelegramFeedback({ type: 'error', text: err.message || 'Errore durante la verifica scadenze.' });
    } finally {
      setTriggeringAlerts(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      setExporting(true);
      const data = await exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pantry-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setRestoreMessage({ type: 'error', text: 'Failed to export backup.' });
    } finally {
      setExporting(false);
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        setImporting(true);
        setRestoreMessage(null);
        const content = event.target?.result as string;
        const backupData = JSON.parse(content);

        if (!backupData || !Array.isArray(backupData.items)) {
          throw new Error('File does not contain valid pantry backup data');
        }

        const confirmMsg = restoreMode === 'replace'
          ? `Replace current pantry with ${backupData.items.length} items from backup?`
          : `Merge ${backupData.items.length} items into your current pantry?`;

        if (!window.confirm(confirmMsg)) {
          setImporting(false);
          return;
        }

        const result = await importBackup(backupData, restoreMode);
        setRestoreMessage({
          type: 'success',
          text: `Successfully restored ${result.restored_items} items in ${restoreMode} mode!`
        });
        onRestoreComplete();
      } catch (err: any) {
        setRestoreMessage({
          type: 'error',
          text: err.message || 'Failed to import backup file'
        });
      } finally {
        setImporting(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Settings & Management</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Configure pantry alert rules, AI keys, and manage data backups.</p>
      </div>

      {/* General Settings Form */}
      <form onSubmit={handleSave} className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-700">
          <Settings className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Application Configuration</h3>
        </div>

        {saveSuccess && (
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs sm:text-sm flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Settings saved successfully!</span>
          </div>
        )}

        <div className="space-y-4">
          {/* Default low stock threshold */}
          <div>
            <label htmlFor="threshold-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Default Low Stock Threshold
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Items without a specific threshold will trigger a low stock alert when their quantity falls to or below this value.
            </p>
            <input
              id="threshold-input"
              type="number"
              step="any"
              min="0"
              required
              value={defaultThreshold}
              onChange={e => setDefaultThreshold(e.target.value)}
              className="w-44 px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-700 transition-colors"
            />
          </div>

          {/* Gemini API Key */}
          <div className="pt-2">
            <label htmlFor="api-key-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Google Gemini API Key
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Used to generate custom UK recipes tailored to your pantry items. Leave empty to use built-in curated recipe templates.
            </p>
            <div className="relative max-w-lg">
              <input
                id="api-key-input"
                type={showApiKey ? 'text' : 'password'}
                value={geminiApiKey}
                onChange={e => setGeminiApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full pl-3 pr-10 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-700 font-mono transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
              Get a free API key at{' '}
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Google AI Studio
              </a>.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* Telegram Expiry Alert Bot Section */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-sky-500" />
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Notifiche Scadenze Telegram</h3>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={telegramEnabled}
              onChange={e => setTelegramEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500"></div>
            <span className="ml-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              {telegramEnabled ? 'Attivo' : 'Disattivato'}
            </span>
          </label>
        </div>

        {telegramFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
              telegramFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
            }`}
          >
            {telegramFeedback.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{telegramFeedback.text}</span>
          </div>
        )}

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bot Token */}
            <div>
              <label htmlFor="telegram-token-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Telegram Bot Token
              </label>
              <div className="relative">
                <input
                  id="telegram-token-input"
                  type={showTelegramToken ? 'text' : 'password'}
                  value={telegramToken}
                  onChange={e => setTelegramToken(e.target.value)}
                  placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                  className="w-full pl-3 pr-10 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowTelegramToken(!showTelegramToken)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showTelegramToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Chat ID */}
            <div>
              <label htmlFor="telegram-chat-id-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Telegram Chat ID
              </label>
              <input
                id="telegram-chat-id-input"
                type="text"
                value={telegramChatId}
                onChange={e => setTelegramChatId(e.target.value)}
                placeholder="es. 123456789 o -10012345678"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono transition-colors"
              />
            </div>
          </div>

          {/* Days ahead */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div>
              <label htmlFor="telegram-days-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Preavviso Scadenze (Giorni)
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Invia una notifica per i prodotti che scadono entro questo numero di giorni.
              </p>
            </div>
            <select
              id="telegram-days-input"
              value={telegramAlertDays}
              onChange={e => setTelegramAlertDays(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 w-32"
            >
              <option value="1">1 giorno</option>
              <option value="2">2 giorni</option>
              <option value="3">3 giorni</option>
              <option value="5">5 giorni</option>
              <option value="7">7 giorni</option>
            </select>
          </div>

          {/* Setup tips */}
          <div className="p-3.5 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-800/60 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <div className="font-semibold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5" /> Come configurare il bot Telegram:
            </div>
            <p>1. Cerca <b>@BotFather</b> su Telegram, scrivi <code>/newbot</code> e copia il Token generato.</p>
            <p>2. Avvia il tuo nuovo bot cliccando su <i>Start</i>, poi contatta <b>@userinfobot</b> per conoscere il tuo ID utente (Chat ID).</p>
          </div>

          {/* Interactive Bot Commands Cheat-Sheet */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
              <span className="flex items-center gap-1.5">
                🤖 <b>Comandi Bot Telegram (Bidirezionale)</b>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-200 dark:border-emerald-800">
                Long Polling Attivo (Zero Porte)
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Puoi inviare questi comandi al tuo bot da qualsiasi luogo (anche senza Tailscale attivo):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
              <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <code className="text-sky-600 dark:text-sky-400 font-bold">/spesa</code>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">Lista della spesa con tasti interattivi per spuntare i prodotti</p>
              </div>
              <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <code className="text-sky-600 dark:text-sky-400 font-bold">/scadenze</code>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">Report istantaneo dei cibi in scadenza o scaduti</p>
              </div>
              <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <code className="text-sky-600 dark:text-sky-400 font-bold">/dispensa</code>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">Riepilogo rapido totale e per zona (Frigo, Freezer, Cantina)</p>
              </div>
              <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <code className="text-sky-600 dark:text-sky-400 font-bold">/aggiungi &lt;nome&gt;</code>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">Aggiunge un prodotto alla lista della spesa (es. <i>/aggiungi Caffè</i>)</p>
              </div>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestTelegram}
              disabled={testingTelegram || !telegramToken || !telegramChatId}
              className="px-4 py-2 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              {testingTelegram ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-500" /> : <Send className="w-3.5 h-3.5 text-sky-500" />}
              <span>Invia Messaggio di Prova</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerAlertsNow}
              disabled={triggeringAlerts || !telegramToken || !telegramChatId}
              className="px-4 py-2 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              {triggeringAlerts ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-500" /> : <Bell className="w-3.5 h-3.5 text-emerald-500" />}
              <span>Verifica e Invia Avvisi Ora</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-sky-600 hover:bg-sky-700 active:bg-sky-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            <span>Salva Configurazione Telegram</span>
          </button>
        </div>
      </div>

      {/* Backup & Restore Panel */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-700">
          <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Backup & Restore</h3>
        </div>

        {restoreMessage && (
          <div
            className={`p-4 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
              restoreMessage.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
            }`}
          >
            {restoreMessage.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{restoreMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Export section */}
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between">
            <div>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-1 flex items-center gap-2">
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Export Pantry Data
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                Download a complete JSON snapshot of all your inventory items, quantities, expiry dates, and settings.
              </p>
            </div>
            <button
              onClick={handleExportBackup}
              disabled={exporting}
              className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Download Backup (JSON)</span>
            </button>
          </div>

          {/* Import section */}
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between">
            <div>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-1 flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Restore from Backup
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
                Upload a previous JSON backup file to restore or merge pantry data.
              </p>

              {/* Mode toggle */}
              <div className="flex items-center gap-4 mb-4 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    value="replace"
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-medium text-slate-700 dark:text-slate-300">Replace entire pantry</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    value="merge"
                    checked={restoreMode === 'merge'}
                    onChange={() => setRestoreMode('merge')}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-medium text-slate-700 dark:text-slate-300">Merge with existing</span>
                </label>
              </div>
            </div>

            <label className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{importing ? 'Restoring Data...' : 'Select JSON File to Restore'}</span>
              <input
                type="file"
                accept=".json"
                onChange={handleFileSelected}
                disabled={importing}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
