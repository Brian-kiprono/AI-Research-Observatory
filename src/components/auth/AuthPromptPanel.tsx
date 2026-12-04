import React, { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { useAuth } from '../../features/authentication/AuthContext.tsx';

export function AuthPromptPanel({
  heading = 'Sign in to Sync Your Research Workspace',
  description = 'Authenticate with Google or email to persist collections, annotations, workspace projects, and attachments in Cloud Firestore.',
}: {
  heading?: string;
  description?: string;
}) {
  const {
    user,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    requestPasswordReset,
    resendVerificationEmail,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user && !user.emailVerified) {
    return (
      <div className="border border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/20 rounded-lg p-6 max-w-lg space-y-4">
        <h2 className="text-base font-semibold text-amber-900 dark:text-amber-200">
          Email Verification Required
        </h2>
        <p className="text-sm text-amber-800 dark:text-amber-300">
          Firestore security rules require a verified email address before accessing or storing
          private research data. Check <strong>{user.email}</strong> for a verification link.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void resendVerificationEmail().then(() => setFeedback('Verification email sent.'))}
            className="px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500"
          >
            Resend verification email
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700"
          >
            Sign out
          </button>
        </div>
        {feedback && <p className="text-xs text-cyan-600 dark:text-cyan-400">{feedback}</p>}
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setFeedback(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        await registerWithEmail(email, password, displayName);
        setFeedback('Account created. Check your inbox for the verification link.');
      } else {
        await requestPasswordReset(email);
        setFeedback('Password reset instructions sent if the account exists.');
      }
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 max-w-lg space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
          <Lock className="w-4 h-4 text-cyan-500" />
          {heading}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{description}</p>
      </div>

      <button
        type="button"
        onClick={() => void signInWithGoogle()}
        className="w-full h-10 px-4 text-sm font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors"
      >
        Continue with Google
      </button>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        <span className="shrink mx-3 text-xs text-slate-500">or email credentials</span>
        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
      </div>

      <div className="flex gap-2 text-xs">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            clearAuthError();
            setFeedback(null);
          }}
          className={`px-3 py-1.5 rounded-md font-medium ${
            mode === 'login'
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              : 'text-slate-500'
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            clearAuthError();
            setFeedback(null);
          }}
          className={`px-3 py-1.5 rounded-md font-medium ${
            mode === 'register'
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              : 'text-slate-500'
          }`}
        >
          Register
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('reset');
            clearAuthError();
            setFeedback(null);
          }}
          className={`px-3 py-1.5 rounded-md font-medium ${
            mode === 'reset'
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              : 'text-slate-500'
          }`}
        >
          Reset password
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'register' && (
          <div>
            <label htmlFor="auth-name" className="block text-xs text-slate-500 mb-1">
              Full Name
            </label>
            <input
              id="auth-name"
              type="text"
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-9 px-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-xs text-slate-500 mb-1">
            Email Address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
          />
        </div>

        {mode !== 'reset' && (
          <div>
            <label htmlFor="auth-password" className="block text-xs text-slate-500 mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-9 px-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:border-cyan-500 disabled:opacity-40"
        >
          <Mail className="w-3.5 h-3.5" />
          {mode === 'login'
            ? 'Sign in with Email'
            : mode === 'register'
              ? 'Create Researcher Account'
              : 'Send Reset Email'}
        </button>
      </form>

      {authError && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {authError}
        </p>
      )}
      {feedback && (
        <p className="text-xs text-cyan-600 dark:text-cyan-400">{feedback}</p>
      )}
    </div>
  );
}
