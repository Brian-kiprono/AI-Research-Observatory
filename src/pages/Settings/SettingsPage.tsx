import React, { useEffect, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { AuthPromptPanel } from '../../components/auth/AuthPromptPanel.tsx';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import {
  exportAllUserData,
  updateUserProfile,
} from '../../services/firebase/workspaceService.ts';
import { useObservatoryStore } from '../../stores/observatoryStore.ts';

const TOPIC_OPTIONS = [
  'Transformer Architectures',
  'Retrieval-Augmented Generation',
  'Reinforcement Learning & Reasoning',
  'AI Agents & Tool Use',
  'Diffusion & Generative Physics Models',
  'Scientific Discovery Using AI',
];

export default function SettingsPage() {
  const { user, profile, logout, deleteAccount, authError } = useAuth();
  const { theme, setTheme } = useObservatoryStore();

  const [displayName, setDisplayName] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setInterests(profile.researchInterests);
      setAlertsEnabled(profile.emailAlertsEnabled);
    }
  }, [profile]);

  const toggleInterest = (topic: string) => {
    setInterests((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic].slice(0, 12),
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;
    await updateUserProfile(user.uid, {
      displayName,
      theme,
      researchInterests: interests,
      emailAlertsEnabled: alertsEnabled,
    });
    setSaveMessage('Preferences saved to Cloud Firestore.');
    setTimeout(() => setSaveMessage(null), 2500);
  };

  const handleExport = async () => {
    if (!user || !user.emailVerified) return;
    const json = await exportAllUserData(user.uid);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `observatory-export-${user.uid.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Profile & Settings
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Manage your researcher profile, interface appearance, research interests, and account
          data.
        </p>
      </div>

      {/* Appearance (Always Available) */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-3">
        <h2 className="text-base font-semibold">Interface Theme</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`px-4 py-2 text-xs font-medium rounded-md border ${
              theme === 'dark'
                ? 'border-cyan-500 bg-cyan-500/10 text-cyan-500'
                : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            Dark Observatory
          </button>
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`px-4 py-2 text-xs font-medium rounded-md border ${
              theme === 'light'
                ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600'
                : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            Light Lab
          </button>
        </div>
      </section>

      {!user || !user.emailVerified ? (
        <AuthPromptPanel
          heading="Researcher Account"
          description="Sign in with Google or verified email to sync profile preferences, export workspace data, or manage account security."
        />
      ) : (
        <>
          <form
            onSubmit={handleSaveProfile}
            className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-semibold">Account Details</h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 hover:border-rose-500"
              >
                Sign out
              </button>
            </div>

            <div>
              <label htmlFor="settings-name" className="block text-xs text-slate-500 mb-1">
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-9 px-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Research Interests (used for Overview recommendations)
              </p>
              <div className="flex flex-wrap gap-2">
                {TOPIC_OPTIONS.map((topic) => {
                  const selected = interests.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleInterest(topic)}
                      className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                        selected
                          ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertsEnabled}
                  onChange={(e) => setAlertsEnabled(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Store research digest preference (note: scheduled email delivery requires
                  deploying a background Firebase Cloud Function scheduler).
                </span>
              </label>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500"
              >
                Save Preferences
              </button>
              {saveMessage && (
                <span className="text-xs text-cyan-600 dark:text-cyan-400">{saveMessage}</span>
              )}
            </div>
          </form>

          {/* Data Export & Account Deletion */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold">Privacy, Data Export & Security</h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleExport()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:border-cyan-500"
              >
                <Download className="w-3.5 h-3.5" />
                Export All Workspace Data (JSON)
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-rose-300 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Account & Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void deleteAccount()}
                    className="px-3 py-2 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-500"
                  >
                    Confirm Permanent Deletion
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {authError && <p className="text-xs text-rose-500">{authError}</p>}
          </section>
        </>
      )}
    </div>
  );
}
