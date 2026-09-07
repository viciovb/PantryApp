import React, { useState, useEffect } from 'react';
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
  CheckCircle,
  Eye,
  EyeOff,
  Mail,
  ArrowLeft
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import {
  setupInitial,
  login,
  verifyMfa,
  requestPasswordReset,
  verifyResetToken,
  submitPasswordReset
} from '../api.js';

interface AuthViewProps {
  forcedMode?: 'setup' | 'login';
  resetToken?: string | null;
  onClearResetToken?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  forcedMode,
  resetToken,
  onClearResetToken
}) => {
  const { setupNeeded, setUser, setSetupNeeded } = useAuth();

  // Mode: 'login' | 'setup' | 'forgot' | 'reset'
  const [mode, setMode] = useState<'login' | 'setup' | 'forgot' | 'reset'>(() => {
    if (resetToken) return 'reset';
    if (forcedMode === 'setup' || (forcedMode === undefined && setupNeeded)) return 'setup';
    return 'login';
  });

  // Setup form states
  const [primaryUsername, setPrimaryUsername] = useState('vicio');
  const [primaryDisplayName, setPrimaryDisplayName] = useState('Vincenzo');
  const [primaryEmail, setPrimaryEmail] = useState('viciovb@gmail.com');
  const [primaryPassword, setPrimaryPassword] = useState('');
  const [includeSecondary, setIncludeSecondary] = useState(true);
  const [secondaryUsername, setSecondaryUsername] = useState('alessia');
  const [secondaryDisplayName, setSecondaryDisplayName] = useState('Alessia');
  const [secondaryEmail, setSecondaryEmail] = useState('alecip88@gmail.com');
  const [secondaryPassword, setSecondaryPassword] = useState('');

  // Login form states
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // MFA challenge state
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSubmitted, setForgotSubmitted] = useState(false);

  // Reset Password state
  const [activeResetToken, setActiveResetToken] = useState<string | null>(resetToken || null);
  const [resetValidating, setResetValidating] = useState(false);
  const [resetTokenValid, setResetTokenValid] = useState<boolean | null>(null);
  const [resetUser, setResetUser] = useState<{ username: string; email?: string; mfaRequired?: boolean } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetMfaCode, setResetMfaCode] = useState('');

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Verify reset token when provided
  useEffect(() => {
    if (resetToken) {
      setMode('reset');
      setActiveResetToken(resetToken);
      setResetValidating(true);
      setError(null);
      verifyResetToken(resetToken)
        .then(res => {
          if (res.valid) {
            setResetTokenValid(true);
            setResetUser({
              username: res.username || '',
              email: res.email || undefined,
              mfaRequired: !!res.mfaRequired
            });
          } else {
            setResetTokenValid(false);
            setError(res.error || 'This password reset link is invalid or has expired.');
          }
        })
        .catch(err => {
          setResetTokenValid(false);
          setError(err.message || 'Failed to verify reset link.');
        })
        .finally(() => {
          setResetValidating(false);
        });
    }
  }, [resetToken]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!primaryUsername.trim() || !primaryPassword) {
      setError('Please enter username and password for the primary account.');
      return;
    }

    if (includeSecondary && (!secondaryUsername.trim() || !secondaryPassword)) {
      setError('Please enter username and password for the second account (or uncheck it).');
      return;
    }

    try {
      setSubmitting(true);
      const res = await setupInitial(
        {
          username: primaryUsername.trim(),
          displayName: primaryDisplayName.trim() || primaryUsername.trim(),
          email: primaryEmail.trim() || undefined,
          password: primaryPassword
        },
        includeSecondary
          ? {
              username: secondaryUsername.trim(),
              displayName: secondaryDisplayName.trim() || secondaryUsername.trim(),
              email: secondaryEmail.trim() || undefined,
              password: secondaryPassword
            }
          : undefined
      );

      setSetupNeeded(false);
      setUser(res.user);
    } catch (err: any) {
      setError(err.message || 'Error during initial setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!loginIdentifier.trim() || !loginPassword) {
      setError('Please enter username/email and password.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await login(loginIdentifier.trim(), loginPassword);
      if (res.mfaRequired && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        setMfaCode('');
      } else if (res.user) {
        setUser(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!challengeToken || !mfaCode.trim()) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await verifyMfa(challengeToken, mfaCode.trim());
      setUser(res.user);
    } catch (err: any) {
      setError(err.message || 'Invalid or expired TOTP code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!forgotEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }

    try {
      setSubmitting(true);
      await requestPasswordReset(forgotEmail.trim());
      setForgotSubmitted(true);
      setSuccessMessage('If an account matches this email, a reset link has been sent. Please check your inbox.');
    } catch (err: any) {
      setError(err.message || 'Error requesting password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!activeResetToken) {
      setError('Reset token is missing.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (resetUser?.mfaRequired && (!resetMfaCode || resetMfaCode.trim().length < 6)) {
      setError('Please enter your 6-digit MFA verification code.');
      return;
    }

    try {
      setSubmitting(true);
      await submitPasswordReset({
        token: activeResetToken,
        newPassword,
        mfaCode: resetUser?.mfaRequired ? resetMfaCode.trim() : undefined
      });

      setSuccessMessage('Password reset successfully! You can now log in with your new password.');
      setMode('login');
      if (resetUser?.username) {
        setLoginIdentifier(resetUser.username);
      }
      setNewPassword('');
      setConfirmPassword('');
      setResetMfaCode('');
      setActiveResetToken(null);
      if (onClearResetToken) {
        onClearResetToken();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const subtitle = () => {
    if (mode === 'setup') return 'Initial Security Setup';
    if (mode === 'forgot') return 'Password Recovery';
    if (mode === 'reset') return 'Set a New Password';
    if (challengeToken) return 'Two-Factor Authentication (MFA)';
    return 'Restricted Pantry Access';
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
          {subtitle()}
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

          {successMessage && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-start gap-2.5">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* 1. SETUP WIZARD */}
          {mode === 'setup' && (
            <form onSubmit={handleSetupSubmit} className="space-y-6">
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                👋 <strong>Welcome to Pantry Hub!</strong> Since remote access is active, set up secure accounts for you and your family. You can also enable two-factor authentication (TOTP) in Settings.
              </div>

              {/* Account 1 */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  <UserIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Your Account (Primary)</span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Display name
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryDisplayName}
                    onChange={e => setPrimaryDisplayName(e.target.value)}
                    placeholder="e.g. Vincenzo"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryUsername}
                    onChange={e => setPrimaryUsername(e.target.value)}
                    placeholder="e.g. vicio"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={primaryEmail}
                    onChange={e => setPrimaryEmail(e.target.value)}
                    placeholder="e.g. viciovb@gmail.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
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
                    placeholder="Secure password"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Account 2 (Spouse / Family) */}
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
                    Create account for your spouse / family member
                  </span>
                </label>

                {includeSecondary && (
                  <div className="pl-4 border-l-2 border-indigo-200 dark:border-indigo-900/60 space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Display name
                      </label>
                      <input
                        type="text"
                        required={includeSecondary}
                        value={secondaryDisplayName}
                        onChange={e => setSecondaryDisplayName(e.target.value)}
                        placeholder="e.g. Alessia"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        required={includeSecondary}
                        value={secondaryUsername}
                        onChange={e => setSecondaryUsername(e.target.value)}
                        placeholder="e.g. alessia"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Email address
                      </label>
                      <input
                        type="email"
                        value={secondaryEmail}
                        onChange={e => setSecondaryEmail(e.target.value)}
                        placeholder="e.g. alecip88@gmail.com"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
                        placeholder="Password for second account"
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
                <span>Save Credentials & Get Started</span>
              </button>
            </form>
          )}

          {/* 2. MFA CHALLENGE PROMPT */}
          {mode === 'login' && challengeToken && (
            <form onSubmit={handleMfaSubmit} className="space-y-6">
              <div className="text-center space-y-1">
                <div className="mx-auto w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-2">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Verification Code
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Open your authenticator app and enter the 6-digit code.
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
                  <span>Verify and Enter</span>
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
                  Back to password login
                </button>
              </div>
            </form>
          )}

          {/* 3. REGULAR LOGIN FORM */}
          {mode === 'login' && !challengeToken && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Username or Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={loginIdentifier}
                    onChange={e => setLoginIdentifier(e.target.value)}
                    placeholder="Username or Email"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                      setSuccessMessage(null);
                    }}
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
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
                  <span>Sign In</span>
                </button>
              </div>
            </form>
          )}

          {/* 4. FORGOT PASSWORD FORM */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="text-center space-y-1 mb-4">
                <div className="mx-auto w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2">
                  <Mail className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Forgot Password?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter the email associated with your account and we will send you a reset link.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)}
                    placeholder="e.g. viciovb@gmail.com"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={submitting || !forgotEmail.trim()}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-medium text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Send Reset Link</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setSuccessMessage(null);
                  }}
                  className="w-full py-2 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </form>
          )}

          {/* 5. RESET PASSWORD FORM */}
          {mode === 'reset' && (
            <div>
              {resetValidating ? (
                <div className="py-8 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 mx-auto animate-spin text-emerald-600" />
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Verifying reset link...
                  </p>
                </div>
              ) : resetTokenValid === false ? (
                <div className="text-center space-y-4 py-4">
                  <div className="mx-auto w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Invalid or Expired Link
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This password reset link is invalid, has expired, or has already been used.
                  </p>
                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError(null);
                        setSuccessMessage(null);
                        if (onClearResetToken) onClearResetToken();
                      }}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                    >
                      Request a New Link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                        setSuccessMessage(null);
                        if (onClearResetToken) onClearResetToken();
                      }}
                      className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <div className="text-center space-y-1 mb-4">
                    <div className="mx-auto w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2">
                      <Lock className="w-5 h-5" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Reset Your Password
                    </h2>
                    {resetUser && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Resetting password for <strong>{resetUser.username}</strong>
                        {resetUser.email ? ` (${resetUser.email})` : ''}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoFocus
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full pl-9 pr-10 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {resetUser?.mfaRequired && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1 flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>MFA Verification Code</span>
                      </label>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                        Because two-factor authentication is active on your account, please enter your 6-digit TOTP code:
                      </p>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={resetMfaCode}
                        onChange={e => setResetMfaCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="000000"
                        className="w-full text-center tracking-widest font-mono text-lg font-bold py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="pt-2 space-y-2">
                    <button
                      type="submit"
                      disabled={submitting || newPassword.length < 8 || newPassword !== confirmPassword || (!!resetUser?.mfaRequired && resetMfaCode.length < 6)}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-medium text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                    >
                      {submitting ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                      <span>Reset Password</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                        setSuccessMessage(null);
                        if (onClearResetToken) onClearResetToken();
                      }}
                      className="w-full py-2 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
