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
  HelpCircle,
  Mic,
  Copy,
  ShieldCheck,
  QrCode,
  User as UserIcon,
  Users,
  UserPlus,
  KeyRound,
  LogOut,
  Mail,
  Trash2,
  Sliders
} from 'lucide-react';
import { AppSettings, User, MfaSetupResponse } from '../types.js';
import {
  exportBackup,
  importBackup,
  testTelegram,
  triggerTelegramAlerts,
  regenerateAlexaKey,
  getMfaSetup,
  enableMfa,
  disableMfa,
  getUsers,
  addUser,
  deleteUser,
  testSmtpEmail
} from '../api.js';
import { useAuth } from '../context/AuthContext.js';

interface SettingsViewProps {
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => Promise<void> | void;
  onRestoreComplete: () => void;
}

const ALEXA_INTERACTION_MODEL_JSON = JSON.stringify({
  interactionModel: {
    languageModel: {
      invocationName: "dispensa",
      intents: [
        { name: "AMAZON.CancelIntent", samples: ["annulla", "cancella"] },
        { name: "AMAZON.HelpIntent", samples: ["aiuto", "cosa posso fare", "come funziona"] },
        { name: "AMAZON.StopIntent", samples: ["basta", "stop", "esci", "chiudi"] },
        { name: "AMAZON.NavigateHomeIntent", samples: [] },
        {
          name: "AggiungiSpesaIntent",
          slots: [{ name: "prodotto", type: "AMAZON.Food" }],
          samples: [
            "aggiungi {prodotto}",
            "aggiungi {prodotto} alla spesa",
            "aggiungi {prodotto} alla lista",
            "aggiungi {prodotto} alla lista della spesa",
            "metti {prodotto} nella spesa",
            "metti {prodotto} nella lista della spesa",
            "segna {prodotto}",
            "compra {prodotto}",
            "ricordami di comprare {prodotto}"
          ]
        }
      ],
      types: []
    }
  }
}, null, 2);

const getAlexaLambdaCode = (endpointUrl: string, apiKey: string) => `/* Skill Alexa per Pantry App */
const Alexa = require('ask-sdk-core');
const https = require('https');
const http = require('http');
const dns = require('dns');

if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const PANTRY_URL = '${endpointUrl}';
const ALEXA_API_KEY = '${apiKey}';

function aggiungiProdottoPantry(prodotto) {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(PANTRY_URL);
      const isHttps = parsedUrl.protocol === 'https:';
      const client = isHttps ? https : http;
      const postData = JSON.stringify({ item: prodotto });

      const agent = isHttps
        ? new https.Agent({ family: 4, keepAlive: false })
        : new http.Agent({ family: 4, keepAlive: false });

      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'POST',
        agent: agent,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'x-api-key': ALEXA_API_KEY
        },
        timeout: 2500
      };

      const req = client.request(options, (res) => {
        let responseBody = '';
        res.on('data', (chunk) => { responseBody += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(responseBody);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || ('Errore HTTP ' + res.statusCode)));
            }
          } catch (e) {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ message: responseBody });
            } else {
              reject(new Error('Errore HTTP ' + res.statusCode));
            }
          }
        });
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Timeout richiesta alla Dispensa'));
      });

      req.write(postData);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
  },
  handle(handlerInput) {
    const speakOutput = 'Ciao! Sono Dispensa. Cosa vuoi aggiungere alla tua lista della spesa? Ad esempio: aggiungi latte.';
    return handlerInput.responseBuilder.speak(speakOutput).reprompt('Cosa vuoi aggiungere?').getResponse();
  }
};

const AggiungiSpesaIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AggiungiSpesaIntent';
  },
  async handle(handlerInput) {
    const slots = handlerInput.requestEnvelope.request.intent.slots;
    const prodotto = slots && slots.prodotto && slots.prodotto.value;
    if (!prodotto) {
      return handlerInput.responseBuilder.speak('Non ho capito quale prodotto aggiungere. Riprova.').getResponse();
    }
    try {
      const result = await aggiungiProdottoPantry(prodotto);
      return handlerInput.responseBuilder.speak(result.message || \`Ho aggiunto \${prodotto} alla spesa!\`).getResponse();
    } catch (err) {
      console.error('Errore chiamata Pantry:', err);
      return handlerInput.responseBuilder.speak('Non sono riuscito a contattare la tua Dispensa: ' + (err.message || 'errore di rete') + '. Verifica che Tailscale Funnel sia attivo sulla tua macchina.').getResponse();
    }
  }
};

const HelpIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.HelpIntent';
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak('Puoi dirmi: aggiungi il latte alla lista della spesa.').getResponse();
  }
};

const CancelAndStopIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && (Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.CancelIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.StopIntent');
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak('A presto!').getResponse();
  }
};

const ErrorHandler = {
  canHandle() { return true; },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak('Si è verificato un errore momentaneo. Riprova tra poco.').getResponse();
  }
};

exports.handler = Alexa.SkillBuilders.custom()
  .addRequestHandlers(LaunchRequestHandler, AggiungiSpesaIntentHandler, HelpIntentHandler, CancelAndStopIntentHandler)
  .addErrorHandlers(ErrorHandler)
  .lambda();
`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onRestoreComplete
}) => {
  const [defaultThreshold, setDefaultThreshold] = useState('1');
  const [trackQuantities, setTrackQuantities] = useState(settings.track_quantities !== 'false');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [showOpenaiApiKey, setShowOpenaiApiKey] = useState(false);
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openai'>('gemini');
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

  // Alexa Voice Assistant States
  const [alexaEnabled, setAlexaEnabled] = useState(false);
  const [alexaApiKey, setAlexaApiKey] = useState('');
  const [showAlexaKey, setShowAlexaKey] = useState(false);
  const [regeneratingAlexaKey, setRegeneratingAlexaKey] = useState(false);
  const [savingAlexa, setSavingAlexa] = useState(false);
  const [alexaSaveSuccess, setAlexaSaveSuccess] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedLambda, setCopiedLambda] = useState(false);
  const [copiedModel, setCopiedModel] = useState(false);

  // Email & SMTP States
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpFrom, setSmtpFrom] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailSaveSuccess, setEmailSaveSuccess] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailFeedback, setTestEmailFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Backup & Restore states
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('replace');
  const [restoreMessage, setRestoreMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Auth & MFA States
  let authContext: ReturnType<typeof useAuth> | undefined;
  try {
    authContext = useAuth();
  } catch {
    authContext = undefined;
  }
  const user = authContext?.user;
  const checkAuth = authContext?.checkAuth || (() => Promise.resolve());
  const isAdmin = user ? user.role === 'admin' : true;

  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupResponse | null>(null);
  const [mfaCodeInput, setMfaCodeInput] = useState('');
  const [loadingMfaSetup, setLoadingMfaSetup] = useState(false);
  const [enablingMfa, setEnablingMfa] = useState(false);
  const [mfaFeedback, setMfaFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showDisableMfa, setShowDisableMfa] = useState(false);
  const [disablePasswordInput, setDisablePasswordInput] = useState('');
  const [disablingMfa, setDisablingMfa] = useState(false);

  // Users state
  const [usersList, setUsersList] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'member' | 'admin'>('member');
  const [addingUser, setAddingUser] = useState(false);
  const [userFeedback, setUserFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<number | null>(null);

  const loadUsers = async () => {
    if (!user || user.role !== 'admin') return;
    try {
      setLoadingUsers(true);
      const data = await getUsers();
      setUsersList(data);
    } catch {
      // ignore
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleDeleteUser = async (targetUser: User) => {
    if (!isAdmin) return;
    try {
      setDeletingUserId(targetUser.id);
      setUserFeedback(null);
      await deleteUser(targetUser.id);
      setUserFeedback({ type: 'success', text: `Account for ${targetUser.displayName || targetUser.username} deleted successfully.` });
      setUserToDelete(null);
      await loadUsers();
    } catch (err: any) {
      setUserFeedback({ type: 'error', text: err.message || 'Failed to delete user.' });
    } finally {
      setDeletingUserId(null);
    }
  };

  useEffect(() => {
    if (user) {
      loadUsers();
    }
  }, [user]);

  const handleStartMfaSetup = async () => {
    try {
      setLoadingMfaSetup(true);
      setMfaFeedback(null);
      const data = await getMfaSetup();
      setMfaSetupData(data);
      setMfaCodeInput('');
    } catch (err: any) {
      setMfaFeedback({ type: 'error', text: err.message || 'Unable to start MFA configuration' });
    } finally {
      setLoadingMfaSetup(false);
    }
  };

  const handleConfirmEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaSetupData || !mfaCodeInput.trim()) return;

    try {
      setEnablingMfa(true);
      setMfaFeedback(null);
      await enableMfa(mfaSetupData.secret, mfaCodeInput.trim());
      setMfaFeedback({ type: 'success', text: 'MFA (TOTP) successfully enabled on your account!' });
      setMfaSetupData(null);
      setMfaCodeInput('');
      await checkAuth();
      await loadUsers();
    } catch (err: any) {
      setMfaFeedback({ type: 'error', text: err.message || 'Invalid TOTP code. Please try again.' });
    } finally {
      setEnablingMfa(false);
    }
  };

  const handleConfirmDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePasswordInput) return;

    try {
      setDisablingMfa(true);
      setMfaFeedback(null);
      await disableMfa(disablePasswordInput);
      setMfaFeedback({ type: 'success', text: 'MFA successfully disabled.' });
      setShowDisableMfa(false);
      setDisablePasswordInput('');
      await checkAuth();
      await loadUsers();
    } catch (err: any) {
      setMfaFeedback({ type: 'error', text: err.message || 'Incorrect password.' });
    } finally {
      setDisablingMfa(false);
    }
  };

  const handleAddSpouseUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newPassword) return;

    try {
      setAddingUser(true);
      setUserFeedback(null);
      await addUser({
        username: newUsername.trim(),
        displayName: newDisplayName.trim() || newUsername.trim(),
        email: newEmail.trim() || undefined,
        role: newRole,
        password: newPassword
      });
      setUserFeedback({ type: 'success', text: `Account for ${newDisplayName || newUsername} created successfully!` });
      setNewUsername('');
      setNewDisplayName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('member');
      setShowAddUser(false);
      await loadUsers();
    } catch (err: any) {
      setUserFeedback({ type: 'error', text: err.message || 'Error creating account' });
    } finally {
      setAddingUser(false);
    }
  };

  useEffect(() => {
    if (settings) {
      setDefaultThreshold(settings.default_low_stock_threshold || '1');
      setTrackQuantities(settings.track_quantities !== 'false');
      setGeminiApiKey(settings.gemini_api_key || '');
      setOpenaiApiKey(settings.openai_api_key || '');
      setAiProvider((settings.ai_provider as 'gemini' | 'openai') || 'gemini');
      setTelegramEnabled(settings.telegram_enabled === 'true');
      setTelegramToken(settings.telegram_bot_token || '');
      setTelegramChatId(settings.telegram_chat_id || '');
      setTelegramAlertDays(settings.telegram_alert_days || '3');
      setAlexaEnabled(settings.alexa_enabled === 'true');
      setAlexaApiKey(settings.alexa_api_key || '');
      setSmtpHost(settings.smtp_host || 'smtp.gmail.com');
      setSmtpPort(settings.smtp_port || '587');
      setSmtpUser(settings.smtp_user || '');
      setSmtpPass(settings.smtp_pass || '');
      setSmtpSecure(settings.smtp_secure === 'true' || settings.smtp_port === '465');
      setSmtpFrom(settings.smtp_from || '');
      if (user?.email) {
        setTestEmailRecipient(prev => prev || user.email || '');
      }
    }
  }, [settings, user]);

  const handleSaveEmailSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingEmail(true);
      await onSaveSettings({
        ...settings,
        smtp_host: smtpHost.trim(),
        smtp_port: smtpPort.trim(),
        smtp_user: smtpUser.trim(),
        smtp_pass: smtpPass.trim(),
        smtp_secure: smtpSecure ? 'true' : 'false',
        smtp_from: smtpFrom.trim()
      });
      setEmailSaveSuccess(true);
      setTimeout(() => setEmailSaveSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSavingEmail(false);
    }
  };

  const handleTestEmail = async () => {
    const recipient = testEmailRecipient.trim() || user?.email || smtpUser.trim();
    if (!recipient) {
      setTestEmailFeedback({ type: 'error', text: 'Please specify a recipient email address.' });
      return;
    }
    try {
      setSendingTestEmail(true);
      setTestEmailFeedback(null);
      // Auto-save the current settings first
      await onSaveSettings({
        ...settings,
        smtp_host: smtpHost.trim(),
        smtp_port: smtpPort.trim(),
        smtp_user: smtpUser.trim(),
        smtp_pass: smtpPass.trim(),
        smtp_secure: smtpSecure ? 'true' : 'false',
        smtp_from: smtpFrom.trim()
      });
      await testSmtpEmail(recipient);
      setTestEmailFeedback({ type: 'success', text: `Test email successfully sent to ${recipient}!` });
    } catch (err: any) {
      setTestEmailFeedback({ type: 'error', text: err.message || 'Failed to send test email. Check your SMTP settings.' });
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await onSaveSettings({
        ...settings,
        default_low_stock_threshold: defaultThreshold,
        track_quantities: trackQuantities ? 'true' : 'false',
        gemini_api_key: geminiApiKey.trim(),
        openai_api_key: openaiApiKey.trim(),
        ai_provider: aiProvider,
        telegram_enabled: telegramEnabled ? 'true' : 'false',
        telegram_bot_token: telegramToken.trim(),
        telegram_chat_id: telegramChatId.trim(),
        telegram_alert_days: telegramAlertDays,
        alexa_enabled: alexaEnabled ? 'true' : 'false',
        alexa_api_key: alexaApiKey.trim()
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const copyToClipboard = async (text: string, type: 'key' | 'url' | 'lambda' | 'model') => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // ignore clipboard error
    }
    if (type === 'key') {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2500);
    } else if (type === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } else if (type === 'lambda') {
      setCopiedLambda(true);
      setTimeout(() => setCopiedLambda(false), 2500);
    } else if (type === 'model') {
      setCopiedModel(true);
      setTimeout(() => setCopiedModel(false), 2500);
    }
  };

  const handleSaveAlexa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingAlexa(true);
      await onSaveSettings({
        ...settings,
        default_low_stock_threshold: defaultThreshold,
        gemini_api_key: geminiApiKey.trim(),
        telegram_enabled: telegramEnabled ? 'true' : 'false',
        telegram_bot_token: telegramToken.trim(),
        telegram_chat_id: telegramChatId.trim(),
        telegram_alert_days: telegramAlertDays,
        alexa_enabled: alexaEnabled ? 'true' : 'false',
        alexa_api_key: alexaApiKey.trim()
      });
      setAlexaSaveSuccess(true);
      setTimeout(() => setAlexaSaveSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSavingAlexa(false);
    }
  };

  const handleRegenerateKey = async () => {
    if (!window.confirm('Are you sure you want to regenerate the Alexa API key? You will need to update it in your Amazon Skill configuration.')) {
      return;
    }
    try {
      setRegeneratingAlexaKey(true);
      const res = await regenerateAlexaKey();
      setAlexaApiKey(res.alexa_api_key);
      await onSaveSettings({
        ...settings,
        alexa_api_key: res.alexa_api_key
      });
    } catch (err) {
      console.error('Failed to regenerate key:', err);
    } finally {
      setRegeneratingAlexaKey(false);
    }
  };

  const handleTestTelegram = async () => {
    try {
      setTestingTelegram(true);
      setTelegramFeedback(null);
      const res = await testTelegram(telegramToken.trim(), telegramChatId.trim());
      setTelegramFeedback({ type: 'success', text: res.message || 'Test message sent successfully!' });
    } catch (err: any) {
      setTelegramFeedback({ type: 'error', text: err.message || 'Failed to send test message.' });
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
          ? `Alert sent to Telegram for ${res.count} item(s)!`
          : `No alert sent: ${res.message}`
      });
    } catch (err: any) {
      setTelegramFeedback({ type: 'error', text: err.message || 'Error checking expiry dates.' });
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
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isAdmin
            ? 'Configure pantry alert rules, integrations, and manage data backups.'
            : 'Configure low stock alert rules and manage your account security.'}
        </p>
      </div>

      {/* Pantry & Inventory Preferences Section */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-4 transition-colors">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-700">
          <Sliders className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
              Pantry & Inventory Preferences
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize how products and quantities are managed in your pantry
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between py-2">
          <div className="max-w-xl pr-4">
            <label htmlFor="track-quantities-toggle" className="text-sm font-semibold text-slate-800 dark:text-slate-200 block cursor-pointer">
              Track Product Quantities
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {trackQuantities
                ? 'Items track specific numerical amounts and units (e.g. 2 pcs, 500 g). When adding an existing product, its quantity will automatically be increased.'
                : 'Pantry operates as a simple inventory checklist without quantities. When adding an existing product, the system will alert you that it is already in your pantry.'}
            </p>
          </div>
          <input
            id="track-quantities-toggle"
            type="checkbox"
            checked={trackQuantities}
            onChange={async (e) => {
              const newVal = e.target.checked;
              setTrackQuantities(newVal);
              if (onSaveSettings) {
                try {
                  await onSaveSettings({
                    ...settings,
                    track_quantities: newVal ? 'true' : 'false'
                  });
                } catch (err) {
                  console.error('Failed to save track_quantities:', err);
                }
              }
            }}
            className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 cursor-pointer shrink-0"
          />
        </div>
      </div>

      {/* Account, Security & Multi-Factor Authentication (MFA) Section */}
      {user && (
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
                  Account & Security (MFA / 2FA)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage family accounts and secure remote access via Tailscale Funnel
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>{user.displayName} (@{user.username})</span>
                {isAdmin ? (
                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                    Admin
                  </span>
                ) : (
                  <span className="text-[10px] uppercase font-medium px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-300">
                    Member
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => authContext?.logout?.()}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-colors flex items-center gap-1.5"
                title="Sign out of Pantry Hub"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {mfaFeedback && (
            <div
              className={`p-3.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
                mfaFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
              }`}
            >
              {mfaFeedback.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span>{mfaFeedback.text}</span>
            </div>
          )}

          {/* MFA Status Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/80 dark:border-slate-700 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Two-Factor Authentication (TOTP)
                  </span>
                  {user.mfaEnabled ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                      Enabled
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-300">
                      Disabled
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {user.mfaEnabled
                    ? 'Your account requires a 6-digit TOTP code on every sign-in from a new device.'
                    : 'Protect your account using Google Authenticator, Apple Passwords, or 1Password.'}
                </p>
              </div>

              {!user.mfaEnabled ? (
                <button
                  type="button"
                  onClick={handleStartMfaSetup}
                  disabled={loadingMfaSetup || !!mfaSetupData}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 shrink-0"
                >
                  {loadingMfaSetup ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <QrCode className="w-3.5 h-3.5" />
                  )}
                  <span>Set up MFA</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDisableMfa(!showDisableMfa)}
                  className="px-4 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 dark:bg-slate-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors shrink-0"
                >
                  <span>{showDisableMfa ? 'Cancel' : 'Disable MFA'}</span>
                </button>
              )}
            </div>

            {/* MFA Setup In-Progress (QR Code + Code Input) */}
            {mfaSetupData && !user.mfaEnabled && (
              <form
                onSubmit={handleConfirmEnableMfa}
                className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-600 space-y-4"
              >
                <div className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                  1. Scan the QR code with your authenticator app:
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <div className="p-3 bg-white rounded-xl shadow-sm border border-slate-200">
                    <img
                      src={mfaSetupData.qrCodeDataUrl}
                      alt="MFA QR Code"
                      className="w-44 h-44 object-contain"
                    />
                  </div>

                  <div className="space-y-3 flex-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Or manually enter this secret key:
                      <div className="mt-1 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded font-mono text-xs text-slate-800 dark:text-slate-200 select-all break-all">
                        {mfaSetupData.secret}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        2. Enter the 6-digit code to confirm:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="000000"
                          value={mfaCodeInput}
                          onChange={e => setMfaCodeInput(e.target.value.replace(/\D/g, ''))}
                          className="w-36 py-2 px-3 text-center tracking-widest font-mono text-lg font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <button
                          type="submit"
                          disabled={enablingMfa || mfaCodeInput.length < 6}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          {enablingMfa ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          <span>Confirm & Enable</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMfaSetupData(null)}
                          className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* Disable MFA form */}
            {showDisableMfa && user.mfaEnabled && (
              <form
                onSubmit={handleConfirmDisableMfa}
                className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-600 space-y-3"
              >
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  To disable two-factor authentication, enter your current account password:
                </p>
                <div className="flex items-center gap-2 max-w-md">
                  <input
                    type="password"
                    required
                    value={disablePasswordInput}
                    onChange={e => setDisablePasswordInput(e.target.value)}
                    placeholder="Account password"
                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <button
                    type="submit"
                    disabled={disablingMfa || !disablePasswordInput}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {disablingMfa ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    <span>Disable Now</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Family Accounts List & Add Spouse (Admin Only) */}
          {isAdmin && (
            <div className="pt-2 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  <span className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                    Registered Family Accounts ({usersList.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddUser(!showAddUser)}
                  className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{showAddUser ? 'Close' : 'Add Account'}</span>
                </button>
              </div>

              {userFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                    userFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200'
                  }`}
                >
                  {userFeedback.type === 'success' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  )}
                  <span>{userFeedback.text}</span>
                </div>
              )}

              {/* Delete Confirmation Prompt */}
              {userToDelete && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>Confirm Account Deletion</span>
                  </div>
                  <p className="text-xs text-rose-700 dark:text-rose-300">
                    Are you sure you want to delete the account for <strong>{userToDelete.displayName} (@{userToDelete.username})</strong>? All active sessions will be terminated immediately.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(userToDelete)}
                      disabled={deletingUserId === userToDelete.id}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      {deletingUserId === userToDelete.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Yes, Delete Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUserToDelete(null)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Users table */}
              <div className="divide-y divide-slate-100 dark:divide-slate-700/60 border border-slate-200/80 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800/60">
                {usersList.map(u => (
                  <div key={u.id} className="p-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center text-xs uppercase">
                        {u.displayName.charAt(0) || u.username.charAt(0)}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {u.displayName}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                            @{u.username}
                          </span>
                        </div>
                        {u.email && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {u.email}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {u.role === 'admin' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                          Admin
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                          Member
                        </span>
                      )}

                      {u.mfaEnabled ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                          MFA Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-700 text-slate-500">
                          MFA Inactive
                        </span>
                      )}

                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => setUserToDelete(u)}
                          disabled={deletingUserId === u.id}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          title={`Delete ${u.displayName}`}
                        >
                          {deletingUserId === u.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add user form */}
              {showAddUser && (
                <form
                  onSubmit={handleAddSpouseUser}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/80 dark:border-slate-700 space-y-3"
                >
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Create new family member account:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Display name (e.g. Alessia)"
                      value={newDisplayName}
                      onChange={e => setNewDisplayName(e.target.value)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Username (e.g. alessia)"
                      value={newUsername}
                      onChange={e => setNewUsername(e.target.value)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <input
                      type="email"
                      placeholder="Email (e.g. alecip88@gmail.com)"
                      value={newEmail}
                      onChange={e => setNewEmail(e.target.value)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="password"
                      required
                      placeholder="Password"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                    <select
                      value={newRole}
                      onChange={e => setNewRole(e.target.value as 'member' | 'admin')}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="member">Role: Member</option>
                      <option value="admin">Role: Admin</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddUser(false)}
                      className="px-3 py-1.5 text-xs text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={addingUser}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {addingUser ? 'Creating...' : 'Create Account'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* Email & SMTP Settings (Password Recovery) */}
      {isAdmin && (
        <form onSubmit={handleSaveEmailSettings} className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Email & SMTP Settings (Password Recovery)</h3>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 w-fit">
              Password Reset
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure an SMTP service (such as Gmail, Outlook, or custom SMTP) to send password recovery emails and magic reset links to users.
          </p>

          {emailSaveSuccess && (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs sm:text-sm flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Email & SMTP settings saved successfully!</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                SMTP Host
              </label>
              <input
                type="text"
                value={smtpHost}
                onChange={e => setSmtpHost(e.target.value)}
                placeholder="smtp.gmail.com"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                SMTP Port
              </label>
              <input
                type="text"
                value={smtpPort}
                onChange={e => setSmtpPort(e.target.value)}
                placeholder="587"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Username / Email
              </label>
              <input
                type="email"
                value={smtpUser}
                onChange={e => setSmtpUser(e.target.value)}
                placeholder="viciovb@gmail.com"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Password or App Password
              </label>
              <div className="relative">
                <input
                  type={showSmtpPass ? 'text' : 'password'}
                  value={smtpPass}
                  onChange={e => setSmtpPass(e.target.value)}
                  placeholder="16-character App Password"
                  className="w-full pr-10 px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowSmtpPass(!showSmtpPass)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showSmtpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Sender Name & Email ("From")
              </label>
              <input
                type="text"
                value={smtpFrom}
                onChange={e => setSmtpFrom(e.target.value)}
                placeholder="Pantry Hub <viciovb@gmail.com>"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            💡 <strong>Gmail Users:</strong> Standard Google passwords will not work for SMTP. You must generate an <strong>App Password</strong> in your Google Account:
            <span className="block mt-1 font-mono text-[11px]">Google Account &rarr; Security &rarr; 2-Step Verification &rarr; App Passwords</span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={savingEmail}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              {savingEmail ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Save Email Settings</span>
            </button>
          </div>

          {/* Test Email Section */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
              <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Send Test Email</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={testEmailRecipient}
                onChange={e => setTestEmailRecipient(e.target.value)}
                placeholder="recipient@example.com"
                className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={handleTestEmail}
                disabled={sendingTestEmail || !testEmailRecipient.trim()}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                {sendingTestEmail ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Send Test Email</span>
              </button>
            </div>

            {testEmailFeedback && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                  testEmailFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                }`}
              >
                {testEmailFeedback.type === 'success' ? (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{testEmailFeedback.text}</span>
              </div>
            )}
          </div>
        </form>
      )}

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
          {/* Gemini API Key (Admin Only) */}
          {isAdmin && (
            <div className="pt-2">
              <label htmlFor="api-key-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Google Gemini API Key
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                Used to generate custom UK recipes, barcode receipt scans, and multimodal voice/text assistant in Telegram.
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
          )}

          {/* AI Assistant Provider & OpenAI API Key (Admin Only) */}
          {isAdmin && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 space-y-4">
              <div>
                <label htmlFor="ai-provider-select" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                  AI Assistant Provider
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  Select which AI engine powers Telegram natural language voice/text commands and pantry interactions.
                </p>
                <select
                  id="ai-provider-select"
                  value={aiProvider}
                  onChange={e => setAiProvider(e.target.value as 'gemini' | 'openai')}
                  className="w-full max-w-lg px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-700 transition-colors"
                >
                  <option value="gemini">Google Gemini (Recommended - Direct Audio & Multimodal)</option>
                  <option value="openai">OpenAI (Whisper Speech-to-Text + GPT-4o)</option>
                </select>
              </div>

              <div>
                <label htmlFor="openai-api-key-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                  OpenAI API Key
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  Used when OpenAI is selected as your AI provider for Telegram audio transcription (Whisper) and inventory parsing (GPT-4o).
                </p>
                <div className="relative max-w-lg">
                  <input
                    id="openai-api-key-input"
                    type={showOpenaiApiKey ? 'text' : 'password'}
                    value={openaiApiKey}
                    onChange={e => setOpenaiApiKey(e.target.value)}
                    placeholder="sk-proj-..."
                    className="w-full pl-3 pr-10 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-700 font-mono transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpenaiApiKey(!showOpenaiApiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showOpenaiApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
                  Get an API key at{' '}
                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    OpenAI Platform
                  </a>.
                </p>
              </div>
            </div>
          )}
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
      {isAdmin && (
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <BellRing className="w-5 h-5 text-sky-500" />
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Telegram Expiry Alerts</h3>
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
                {telegramEnabled ? 'Active' : 'Disabled'}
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
                  placeholder="e.g. 123456789 or -10012345678"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono transition-colors"
                />
              </div>
            </div>

            {/* Days ahead */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div>
                <label htmlFor="telegram-days-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                  Expiry Alert Notice (Days)
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Send a notification for items expiring within this number of days.
                </p>
              </div>
              <select
                id="telegram-days-input"
                value={telegramAlertDays}
                onChange={e => setTelegramAlertDays(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 w-32"
              >
                <option value="1">1 day</option>
                <option value="2">2 days</option>
                <option value="3">3 days</option>
                <option value="5">5 days</option>
                <option value="7">7 days</option>
              </select>
            </div>

            {/* Setup tips */}
            <div className="p-3.5 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-800/60 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div className="font-semibold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" /> How to set up your Telegram bot:
              </div>
              <p>1. Search for <b>@BotFather</b> on Telegram, send <code>/newbot</code> and copy the generated API Token.</p>
              <p>2. Start your new bot by tapping <i>Start</i>, then contact <b>@userinfobot</b> to get your user Chat ID.</p>
            </div>

            {/* Interactive Bot Commands Cheat-Sheet */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300 space-y-2">
              <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                <span className="flex items-center gap-1.5">
                  🤖 <b>Telegram Bot Commands (Two-Way)</b>
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-200 dark:border-emerald-800">
                  Long Polling Active (Zero Port Forwarding)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                You can send these commands to your bot from anywhere (even without Tailscale active):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                  <code className="text-sky-600 dark:text-sky-400 font-bold">/spesa</code>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">Interactive shopping list with tap-to-complete buttons</p>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                  <code className="text-sky-600 dark:text-sky-400 font-bold">/scadenze</code>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">Instant report of expiring or expired food</p>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                  <code className="text-sky-600 dark:text-sky-400 font-bold">/dispensa</code>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">Quick summary of pantry totals by storage zone</p>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                  <code className="text-sky-600 dark:text-sky-400 font-bold">/aggiungi &lt;name&gt;</code>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">Adds an item to the shopping list (e.g. <i>/aggiungi Coffee</i>)</p>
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
                <span>Send Test Message</span>
              </button>

              <button
                type="button"
                onClick={handleTriggerAlertsNow}
                disabled={triggeringAlerts || !telegramToken || !telegramChatId}
                className="px-4 py-2 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {triggeringAlerts ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-500" /> : <Bell className="w-3.5 h-3.5 text-emerald-500" />}
                <span>Check & Send Alerts Now</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-sky-600 hover:bg-sky-700 active:bg-sky-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Save Telegram Configuration</span>
            </button>
          </div>
        </div>
      )}

      {/* Alexa Voice Assistant Section */}
      {isAdmin && (
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 space-y-6 transition-colors">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Mic className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Alexa Voice Assistant</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Add groceries to your shopping list by talking to your Amazon Echo devices</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={alexaEnabled}
                onChange={e => setAlexaEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
              <span className="ml-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {alexaEnabled ? 'Active' : 'Disabled'}
              </span>
            </label>
          </div>

          {alexaSaveSuccess && (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs sm:text-sm flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Alexa configuration saved successfully!</span>
            </div>
          )}

          <div className="space-y-4">
            {/* API Key */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="alexa-key-input" className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                  Alexa API Key
                </label>
                <button
                  type="button"
                  onClick={handleRegenerateKey}
                  disabled={regeneratingAlexaKey}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${regeneratingAlexaKey ? 'animate-spin' : ''}`} />
                  <span>Regenerate Key</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                Security key to authenticate requests from your Alexa Skill to your pantry application.
              </p>
              <div className="relative max-w-xl flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="alexa-key-input"
                    type={showAlexaKey ? 'text' : 'password'}
                    value={alexaApiKey}
                    onChange={e => setAlexaApiKey(e.target.value)}
                    placeholder="Auto-generated..."
                    className="w-full pl-3 pr-10 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAlexaKey(!showAlexaKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showAlexaKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(alexaApiKey, 'key')}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedKey ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Endpoint URL Helper */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/80 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Webhook Endpoint (Tailscale Funnel):</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(`${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/api/alexa/shopping-list`, 'url')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  {copiedUrl ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrl ? 'Copied!' : 'Copy URL'}</span>
                </button>
              </div>
              <code className="block p-2 bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-600 text-xs text-slate-800 dark:text-slate-200 font-mono break-all select-all">
                {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/api/alexa/shopping-list
              </code>
              <p className="text-[11px] text-slate-400 dark:text-slate-400">
                * Paste this URL into the <code>PANTRY_URL</code> variable in your Alexa Skill code.
              </p>
            </div>

            {/* Quick Copy Skill Assets Buttons */}
            <div className="pt-2">
              <p className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-2">
                Ready-to-Use Alexa Skill Package
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => copyToClipboard(getAlexaLambdaCode(`${typeof window !== 'undefined' ? window.location.origin : 'https://tua-vm.ts.net'}/api/alexa/shopping-list`, alexaApiKey), 'lambda')}
                  className="p-3 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl text-left transition-colors flex items-center justify-between"
                >
                  <div>
                    <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 block">Lambda Code (index.js)</span>
                    <span className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">Pre-filled with your URL and API Key</span>
                  </div>
                  {copiedLambda ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                </button>

                <button
                  type="button"
                  onClick={() => copyToClipboard(ALEXA_INTERACTION_MODEL_JSON, 'model')}
                  className="p-3 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/40 border border-purple-200 dark:border-purple-800/60 rounded-xl text-left transition-colors flex items-center justify-between"
                >
                  <div>
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-200 block">Interaction Model (JSON)</span>
                    <span className="text-[11px] text-purple-700/80 dark:text-purple-300/80">Voice model and utterances</span>
                  </div>
                  {copiedModel ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-purple-600 dark:text-purple-400" />}
                </button>
              </div>
            </div>

            {/* Setup Guide Info */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/30 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">How to activate in 3 steps:</span>
              <ol className="list-decimal pl-4 space-y-1 text-slate-500 dark:text-slate-400">
                <li>On your server, enable Tailscale Funnel: <code className="text-slate-700 dark:text-slate-300">tailscale funnel --bg 3000</code></li>
                <li>Go to <a href="https://developer.amazon.com/alexa/console/ask" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 underline font-medium">developer.amazon.com</a>, create a Skill named <strong>Dispensa</strong> (or <strong>Pantry</strong>) with <strong>Alexa-hosted (Node.js)</strong>.</li>
                <li>Paste the Interaction Model into the <em>JSON Editor</em> and the Lambda Code into <em>Code</em>, then click <strong>Deploy</strong>.</li>
              </ol>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end">
            <button
              type="button"
              onClick={handleSaveAlexa}
              disabled={savingAlexa}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
            >
              {savingAlexa ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Save Alexa Configuration</span>
            </button>
          </div>
        </div>
      )}

      {/* Backup & Restore Panel */}
      {isAdmin && (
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
      )}
    </div>
  );
};
