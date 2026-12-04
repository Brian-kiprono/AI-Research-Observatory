import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  Building2,
  Compass,
  Cpu,
  Database,
  FolderKanban,
  Home,
  Library,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import { useObservatoryStore } from '../../stores/observatoryStore.ts';

const SIDEBAR_ITEMS = [
  { to: '/', label: 'Overview', icon: Home },
  { to: '/research', label: 'Research Papers', icon: BookOpen },
  { to: '/models', label: 'AI Models', icon: Cpu },
  { to: '/discoveries', label: 'Discoveries', icon: Compass },
  { to: '/institutions', label: 'Institutions', icon: Building2 },
  { to: '/datasets', label: 'Datasets & Benchmarks', icon: Database },
  { to: '/topics', label: 'Topics', icon: FolderKanban },
  { to: '/search', label: 'Global Search', icon: Search },
];

const WORKSPACE_ITEMS = [
  { to: '/library', label: 'Personal Library', icon: Library },
  { to: '/workspace', label: 'Research Workspace', icon: FolderKanban },
  { to: '/assistant', label: 'Research Assistant', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { user, signInWithGoogle, logout } = useAuth();
  const { theme, setTheme } = useObservatoryStore();
  const location = useLocation();

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#07090E]/95 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            <svg
              className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="16" cy="16" r="11" stroke="currentColor" strokeWidth="1.75" />
              <ellipse
                cx="16"
                cy="16"
                rx="11"
                ry="4.5"
                transform="rotate(-30 16 16)"
                stroke="#3B82F6"
                strokeWidth="1.4"
              />
              <circle cx="16" cy="16" r="2.2" fill="currentColor" />
            </svg>
            AI Research Observatory
          </Link>
        </div>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary destinations"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <NavLink
            to="/research"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-slate-100 transition-colors ${
                isActive ? 'text-cyan-600 dark:text-cyan-400 underline underline-offset-8' : ''
              }`
            }
          >
            Research
          </NavLink>
          <NavLink
            to="/models"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-slate-100 transition-colors ${
                isActive ? 'text-cyan-600 dark:text-cyan-400 underline underline-offset-8' : ''
              }`
            }
          >
            Models
          </NavLink>
          <NavLink
            to="/discoveries"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-slate-100 transition-colors ${
                isActive ? 'text-cyan-600 dark:text-cyan-400 underline underline-offset-8' : ''
              }`
            }
          >
            Discoveries
          </NavLink>
          <NavLink
            to="/datasets"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-slate-100 transition-colors ${
                isActive ? 'text-cyan-600 dark:text-cyan-400 underline underline-offset-8' : ''
              }`
            }
          >
            Datasets
          </NavLink>
          <NavLink
            to="/workspace"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-slate-100 transition-colors ${
                isActive ? 'text-cyan-600 dark:text-cyan-400 underline underline-offset-8' : ''
              }`
            }
          >
            Workspace
          </NavLink>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          {user ? (
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-cyan-500 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="max-w-[120px] truncate">
                {user.displayName || user.email || 'Account'}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-1.5 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 flex min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-60 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#090C12] p-4 justify-between">
          <div className="space-y-6">
            <div>
              <p className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Observatory
              </p>
              <nav aria-label="Observatory navigation" className="space-y-0.5">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-slate-100 dark:bg-slate-800/80 text-cyan-700 dark:text-cyan-400 font-medium'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-200'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            <div>
              <p className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Researcher Tools
              </p>
              <nav aria-label="Workspace navigation" className="space-y-0.5">
                {WORKSPACE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-slate-100 dark:bg-slate-800/80 text-cyan-700 dark:text-cyan-400 font-medium'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-200'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-2.5 py-2 text-xs font-medium rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors"
            >
              <span>{theme === 'dark' ? 'Dark Interface' : 'Light Interface'}</span>
              {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
            {user && (
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full text-left px-2.5 py-1.5 text-xs text-slate-500 hover:text-rose-500 transition-colors"
              >
                Sign out
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Mobile navigation"
              className="relative w-72 max-w-[85vw] bg-white dark:bg-[#090C12] border-r border-slate-200 dark:border-slate-800 p-4 overflow-y-auto flex flex-col justify-between"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-sm font-semibold">Navigation</span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="p-2 rounded-md text-slate-500 hover:text-slate-200"
                    aria-label="Close menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1">
                  {[...SIDEBAR_ITEMS, ...WORKSPACE_ITEMS].map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileNavOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 text-sm rounded-md ${
                          active
                            ? 'bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 font-medium'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800"
                >
                  <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </nav>
          </div>
        )}

        {/* Main Content Stage */}
        <main id="main-content" className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {children}
          </div>

          <footer className="border-t border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500 dark:text-slate-400">
            <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p>
                AI Research Observatory · Attribution preserved for arXiv, OpenAlex, Crossref, and
                Hugging Face.
              </p>
              <div className="flex items-center gap-4">
                <Link to="/research" className="hover:text-slate-900 dark:hover:text-slate-200">
                  Publications
                </Link>
                <Link to="/models" className="hover:text-slate-900 dark:hover:text-slate-200">
                  Models
                </Link>
                <Link to="/datasets" className="hover:text-slate-900 dark:hover:text-slate-200">
                  Benchmarks
                </Link>
                <Link to="/settings" className="hover:text-slate-900 dark:hover:text-slate-200">
                  Account
                </Link>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
