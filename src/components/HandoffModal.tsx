import React, { useMemo } from 'react';
import { Copy, Download, MessageSquareText, X } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { buildHandoffMarkdown } from '../lib/stats';

export function HandoffModal() {
  const {
    handoffOpen,
    setHandoffOpen,
    requests,
    filteredRequests,
    insights,
    anomalies,
    filters,
    meta,
    showToast,
    askCopilot,
  } = useOperations();

  const markdown = useMemo(() => {
    if (!handoffOpen) return '';
    return buildHandoffMarkdown(requests, filteredRequests, insights, anomalies, filters, meta);
  }, [handoffOpen, requests, filteredRequests, insights, anomalies, filters, meta]);

  if (!handoffOpen) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(markdown);
    showToast('Copied Shift Handoff Brief to clipboard');
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nyc311_handoff_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded Markdown handoff');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="handoff-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onClick={() => setHandoffOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_12px_32px_rgba(15,23,42,0.22)] flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div>
            <h2 id="handoff-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Morning Shift Handoff Brief
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grounded in active extract metrics, traceable Unique Keys, and explicit comparison limits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHandoffOpen(false)}
            aria-label="Close handoff dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 focus-ring cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
            {markdown}
          </pre>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setHandoffOpen(false);
              askCopilot(
                'Review and tighten this shift handoff for the incoming desk supervisor, highlighting the top Unique Keys and verification checks.'
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-lg cursor-pointer"
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Refine with AI Analyst</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .md</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 rounded-lg cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Handoff</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
