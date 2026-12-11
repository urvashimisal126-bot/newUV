import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Keyboard,
  Menu,
  MessageSquareText,
  Monitor,
  Moon,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import type { DashboardTab, DensityMode, ThemePreference } from '../types/requests';

const TABS: { id: DashboardTab; label: string; shortcut: string }[] = [
  { id: 'brief', label: 'Morning Brief', shortcut: '1' },
  { id: 'viz', label: 'Visualizations', shortcut: '2' },
  { id: 'compare', label: 'Compare', shortcut: '3' },
  { id: 'anomalies', label: 'Anomalies', shortcut: '4' },
];

export function DashboardNavbar() {
  const {
    setView,
    activeTab,
    setActiveTab,
    theme,
    setTheme,
    density,
    setDensity,
    copilotOpen,
    setCopilotOpen,
    setShortcutsOpen,
    anomalies,
  } = useOperations();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-element wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-ring cursor-pointer"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setView('landing')}
            className="font-display text-base md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 focus-ring rounded cursor-pointer"
          >
            NYC 311 Ops
          </button>
        </div>

        {/* Zone 2: Clean single-line navigation tabs */}
        <nav
          aria-label="Dashboard sections"
          className="hidden md:flex items-center gap-6 h-full"
        >
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full inline-flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                {t.id === 'anomalies' && anomalies.length > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-red-600 dark:text-red-400">
                    ({anomalies.length})
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-600 dark:bg-teal-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Copilot action + compact workspace settings menu */}
        <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setCopilotOpen(!copilotOpen)}
            aria-expanded={copilotOpen}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs md:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer ${
              copilotOpen
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-teal-600 hover:bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
            }`}
          >
            <MessageSquareText className="w-4 h-4" />
            <span>AI Analyst</span>
            <kbd className="hidden lg:inline-block text-[11px] font-mono opacity-80">⌘K</kbd>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Workspace preferences and actions"
              aria-expanded={menuOpen}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-ring cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_4px_12px_rgba(15,23,42,0.12)] p-2 z-50"
              >
                <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-700">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Morning Analyst Workspace
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Client-side · Local preferences
                  </div>
                </div>

                <div className="py-1.5 border-b border-slate-100 dark:border-slate-700">
                  <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Theme
                  </div>
                  <div className="grid grid-cols-3 gap-1 px-2">
                    {(
                      [
                        { id: 'system', label: 'System', icon: Monitor },
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                      ] as { id: ThemePreference; label: string; icon: React.ComponentType<{ className?: string }> }[]
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const selected = theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTheme(opt.id)}
                          className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="py-1.5 border-b border-slate-100 dark:border-slate-700">
                  <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Table Density
                  </div>
                  {(['compact', 'comfortable'] as DensityMode[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDensity(d)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded cursor-pointer capitalize"
                    >
                      <span>{d}</span>
                      {density === d && <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />}
                    </button>
                  ))}
                </div>

                <div className="pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setShortcutsOpen(true);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Keyboard className="w-3.5 h-3.5" />
                      Keyboard Shortcuts
                    </span>
                    <kbd className="font-mono text-[11px] text-slate-400">?</kbd>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setView('landing');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Load Another Extract</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      {mobileNavOpen && (
        <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                activeTab === t.id
                  ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{t.label}</span>
              {t.id === 'anomalies' && anomalies.length > 0 && (
                <span className="font-mono text-xs text-red-600 dark:text-red-400">
                  {anomalies.length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
