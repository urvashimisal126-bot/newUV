import React from 'react';
import { X } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';

const SHORTCUTS = [
  { keys: '⌘ / Ctrl + K', desc: 'Toggle AI Analyst Copilot drawer' },
  { keys: '⌘ / Ctrl + Shift + F', desc: 'Jump to Visualizations & focus search' },
  { keys: '⌘ / Ctrl + Shift + C', desc: 'Clear all active filters' },
  { keys: '⌘ / Ctrl + 1–4', desc: 'Switch tabs (Brief, Viz, Compare, Anomalies)' },
  { keys: '?', desc: 'Open or close keyboard shortcuts' },
  { keys: 'Esc', desc: 'Close active drawer or dialog' },
];

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen } = useOperations();
  if (!shortcutsOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onClick={() => setShortcutsOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_12px_32px_rgba(15,23,42,0.2)] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
          <h2 id="shortcuts-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={() => setShortcutsOpen(false)}
            aria-label="Close shortcuts dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 focus-ring cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="mt-4 space-y-2.5">
          {SHORTCUTS.map((s) => (
            <li key={s.keys} className="flex items-center justify-between gap-4 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{s.desc}</span>
              <kbd className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                {s.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
