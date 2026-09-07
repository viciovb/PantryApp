import React, { useState } from 'react';
import {
  UtensilsCrossed,
  ShieldCheck,
  KeyRound,
  User as UserIcon,
  Users,
  Lock,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { setupInitial, login, verifyMfa } from '../api.js';

interface AuthViewProps {
  forcedMode?: 'setup' | 'login';
}

export const AuthView: React.FC<AuthViewProps> = ({ forcedMode }) => {
  const { setupNeeded, setUser, setSetupNeeded } = useAuth();
  const isSetup = forcedMode === 'setup' || (forcedMode === undefined && setupNeeded);

  // Setup form states
  const [primaryUsername, setPrimaryUsername] = useState('vicio');
  const [primaryDisplayName, setPrimaryDisplayName] = useState('Vincenzo');
  const [primaryPassword, setPrimaryPassword] = useState('');
  const [includeSecondary, setIncludeSecondary] = useState(true);
  const [secondaryUsername, setSecondaryUsername] = useState('moglie');
  const [secondaryDisplayName, setSecondaryDisplayName] = useState('Moglie');
  const [secondaryPassword, setSecondaryPassword] = useState('');

  // Login form states
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // MFA challenge state
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!primaryUsername.trim() || !primaryPassword) {
      setError('Inserisci nome utente e password per il tuo account.');
      return;
    }

    if (includeSecondary && (!secondaryUsername.trim() || !secondaryPassword)) {
      setError('Inserisci nome utente e password per il secondo account (o deselezionalo).');
      return;
    }

    try {
      setSubmitting(true);
      const res = await setupInitial(
        {
          username: primaryUsername.trim(),
          displayName: primaryDisplayName.trim() || primaryUsername.trim(),
          password: primaryPassword
        },
        includeSecondary
          ? {
              username: secondaryUsername.trim(),
              displayName: secondaryDisplayName.trim() || secondaryUsername.trim(),
              password: secondaryPassword
            }
          : undefined
      );

      setSetupNeeded(false);
      setUser(res.user);
    } catch (err: any) {
      setError(err.message || 'Errore durante la configurazione iniziale.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!loginUsername.trim() || !loginPassword) {
      setError('Inserisci nome utente e password.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await login(loginUsername.trim(), loginPassword);
      if (res.mfaRequired && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        setMfaCode('');
      } else if (res.user) {
        setUser(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Credenziali non corrette.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!challengeToken || !mfaCode.trim()) {
      setError('Inserisci il codice a 6 cifre.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await verifyMfa(challengeToken, mfaCode.trim());
      setUser(res.user);
    } catch (err: any) {
      setError(err.message || 'Codice TOTP non valido o scaduto.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25 mb-4">
          <UtensilsCrossed className="w-8 h-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Pantry Hub
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isSetup
            ? 'Configurazione iniziale di sicurezza'
            : challengeToken
            ? 'Verifica secondo fattore (MFA)'
            : 'Accesso riservato alla dispensa'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white dark:bg-slate-900 py-8 px-6 sm:px-8 shadow-xl shadow-slate-200/50 dark:shadow-none rounded-2xl border border-slate-200/80 dark:border-slate-800 transition-colors">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs sm:text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* SETUP WIZARD */}
          {isSetup ? (
            <form onSubmit={handleSetupSubmit} className="space-y-6">
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                👋 <strong>Benvenuto in Dispensa!</strong> Poiché l'accesso via Funnel è ora attivo, imposta gli account protetti per te e tua moglie. Potrai poi abilitare l'MFA TOTP nelle impostazioni.
              </div>

              {/* Account 1 */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  <UserIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Il tuo account (Principale)</span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Nome visualizzato
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryDisplayName}
                    onChange={e => setPrimaryDisplayName(e.target.value)}
                    placeholder="es. Vincenzo"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Nome utente
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryUsername}
                    onChange={e => setPrimaryUsername(e.target.value)}
                    placeholder="es. vicio"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={primaryPassword}
                    onChange={e => setPrimaryPassword(e.target.value)}
                    placeholder="Password sicura"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Account 2 (Wife/Family) */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeSecondary}
                    onChange={e => setIncludeSecondary(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-500" />
                    Crea account per tua moglie / convivente
                  </span>
                </label>

                {includeSecondary && (
                  <div className="pl-4 border-l-2 border-indigo-200 dark:border-indigo-900/60 space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Nome visualizzato
                      </label>
                      <input
                        type="text"
                        required={includeSecondary}
                        value={secondaryDisplayName}
                        onChange={e => setSecondaryDisplayName(e.target.value)}
                        placeholder="es. Moglie"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Nome utente
                      </label>
                      <input
                        type="text"
                        required={includeSecondary}
                        value={secondaryUsername}
                        onChange={e => setSecondaryUsername(e.target.value)}
                        placeholder="es. moglie"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required={includeSecondary}
                        value={secondaryPassword}
                        onChange={e => setSecondaryPassword(e.target.value)}
                        placeholder="Password per il secondo account"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-6 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-medium text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
              >
                {submitting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>Salva Credenziali e Inizia</span>
              </button>
            </form>
          ) : challengeToken ? (
            /* MFA CHALLENGE PROMPT */
            <form onSubmit={handleMfaSubmit} className="space-y-6">
              <div className="text-center space-y-1">
                <div className="mx-auto w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-2">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Codice di Verifica
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Apri la tua app di autenticazione e inserisci il codice a 6 cifre.
                </p>
              </div>

              <div>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  required
                  value={mfaCode}
                  onChange={e => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full text-center tracking-[0.6em] text-2xl font-mono py-3 px-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold"
                />
              </div>

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={submitting || mfaCode.length < 6}
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 text-white font-medium text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Verifica ed Entra</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setChallengeToken(null);
                    setMfaCode('');
                    setError(null);
                  }}
                  className="w-full py-2 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Torna all'accesso con password
                </button>
              </div>
            </form>
          ) : (
            /* REGULAR LOGIN FORM */
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Nome utente
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={loginUsername}
                    onChange={e => setLoginUsername(e.target.value)}
                    placeholder="Nome utente"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-9 pr-10 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-medium text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Accedi</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
