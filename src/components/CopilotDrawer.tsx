import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, RotateCcw, Send, Settings2, Square, X } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { formatHours, formatSnapshotDateTime } from '../lib/dates';
import { formatBoroughName } from '../lib/stats';
import type { ChartView, DashboardTab } from '../types/requests';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  toolActions?: string[];
  error?: boolean;
}

const QUICK_PROMPTS = [
  {
    label: 'Volume vs. aging split',
    prompt:
      'Compare which borough has the highest total volume vs which desk has the oldest unresolved cases. Cite Unique Keys and explain what to review first.',
  },
  {
    label: 'Explain oldest open',
    prompt:
      'Inspect the oldest open request in the current view, summarize why it may be stalled, and jump to that record.',
  },
  {
    label: 'Summarize anomalies',
    prompt:
      'Summarize the day-over-day anomalies in this extract, highlight comparison limits of a 4-day window, and suggest verification steps.',
  },
  {
    label: 'Draft handoff note',
    prompt:
      'Draft a concise morning shift handoff note covering priority spikes, >48h backlog items with Unique Keys, limits, and next actions.',
  },
];

function renderSafeMarkdown(text: string, onSelectKey: (k: string) => void) {
  const lines = text.split('\n');

  const renderInline = (line: string, lineIdx: number) => {
    // Split on **bold**, `code`, or #UniqueKey (6-10 digits)
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`|#\d{6,10})/g);
    return tokens.map((tok, i) => {
      if (tok.startsWith('**') && tok.endsWith('**')) {
        return (
          <strong key={`${lineIdx}-${i}`} className="font-semibold text-slate-900 dark:text-slate-100">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith('`') && tok.endsWith('`')) {
        return (
          <code
            key={`${lineIdx}-${i}`}
            className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-700 font-mono text-[11px]"
          >
            {tok.slice(1, -1)}
          </code>
        );
      }
      if (/^#\d{6,10}$/.test(tok)) {
        const keyId = tok.slice(1);
        return (
          <button
            key={`${lineIdx}-${i}`}
            type="button"
            onClick={() => onSelectKey(keyId)}
            className="font-mono text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            {tok}
          </button>
        );
      }
      return <React.Fragment key={`${lineIdx}-${i}`}>{tok}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1.5 text-xs leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-slate-400 select-none">•</span>
              <span className="flex-1">{renderInline(trimmed.slice(2), idx)}</span>
            </div>
          );
        }
        if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
          const clean = trimmed.replace(/^#+\s*/, '');
          return (
            <div key={idx} className="font-semibold text-slate-900 dark:text-slate-100 pt-1">
              {clean}
            </div>
          );
        }
        return <p key={idx}>{renderInline(line, idx)}</p>;
      })}
    </div>
  );
}

export function CopilotDrawer() {
  const {
    copilotOpen,
    setCopilotOpen,
    copilotPromptQueue,
    consumeCopilotPrompt,
    copilotInputRef,
    meta,
    requests,
    filteredRequests,
    filteredKpis,
    boroughStats,
    anomalies,
    filters,
    setFilterPatch,
    clearFilters,
    setActiveTab,
    setActiveChart,
    focusRequestRow,
    exportFilteredCsv,
    showToast,
  } = useOperations();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [thinkingDepth, setThinkingDepth] = useState<'fast' | 'deep'>('fast');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const buildContextSummary = useCallback(() => {
    const topRows = [...filteredRequests]
      .sort((a, b) => (b.isOpen ? 1 : 0) - (a.isOpen ? 1 : 0) || b.ageHours - a.ageHours)
      .slice(0, 20)
      .map(
        (r) =>
          `#${r.uniqueKey} | ${r.createdDate} | ${r.borough} | ${r.agency} | ${r.problem} (${r.problemDetail}) | ${r.streetName} | ${r.status} | age=${r.ageHours.toFixed(1)}h`
      );

    const activeFilterText =
      [
        filters.borough !== 'ALL' ? `borough=${filters.borough}` : null,
        filters.problem !== 'ALL' ? `problem=${filters.problem}` : null,
        filters.agency !== 'ALL' ? `agency=${filters.agency}` : null,
        filters.status !== 'ALL' ? `status=${filters.status}` : null,
        filters.ageBucket !== 'ALL' ? `age=${filters.ageBucket}` : null,
        filters.day !== 'ALL' ? `day=${filters.day}` : null,
        filters.search ? `search=${filters.search}` : null,
      ]
        .filter(Boolean)
        .join(', ') || 'None (full extract)';

    return [
      `Extract: ${meta?.fileName || 'sample'} | Total Rows: ${requests.length} | Days: ${meta?.dayCount || 4} | Snapshot: ${meta ? formatSnapshotDateTime(meta.snapshotTs) : '—'}`,
      `Active Filters: ${activeFilterText} | Matching Rows: ${filteredRequests.length}`,
      `View KPIs: Open=${filteredKpis.openCount} (${filteredKpis.openRatePct.toFixed(1)}%), Overdue>48h=${filteredKpis.overdue48Count}, MedianClose=${formatHours(filteredKpis.medianCloseHours)}, OldestOpen=${filteredKpis.oldestOpen ? `#${filteredKpis.oldestOpen.uniqueKey} (${filteredKpis.oldestOpen.borough}, ${filteredKpis.oldestOpen.problem}, ${filteredKpis.oldestOpen.ageHours.toFixed(1)}h)` : 'none'}`,
      `Borough Breakdown (current view):`,
      ...boroughStats.map(
        (b) =>
          `- ${b.borough}: total=${b.total}, per100k=${b.per100k.toFixed(1)}, perSqMi=${b.perSqMi.toFixed(1)}, open=${b.openCount}, overdue>48h=${b.overdue48Count}, medianOpenAge=${formatHours(b.medianOpenAgeHours)}`
      ),
      `Detected Anomalies (z>=2.0):`,
      ...(anomalies.length > 0
        ? anomalies.slice(0, 6).map(
            (a) =>
              `- ${a.borough} · ${a.problem} on ${a.latestDay}: ${a.latestCount} vs ${a.baselineMean.toFixed(1)}±${a.baselineStd.toFixed(1)} (+${Math.round(a.pctChange)}%, z=${a.zScore.toFixed(1)}, keys: ${a.sampleKeys.slice(0, 3).map((k) => `#${k}`).join(', ')})`
          )
        : ['- None']),
      `Sample Matching Rows (top 20 prioritized by open age):`,
      ...topRows,
    ].join('\n');
  }, [filteredRequests, filters, meta, requests.length, filteredKpis, boroughStats, anomalies]);

  const executeToolCalls = useCallback(
    (calls: Array<{ name?: string; args?: Record<string, unknown> }>) => {
      const summaries: string[] = [];
      for (const call of calls) {
        const name = call.name;
        const args = call.args || {};

        if (name === 'applyFilter') {
          const patch: Record<string, string> = {};
          if (typeof args.borough === 'string') patch.borough = args.borough.toUpperCase();
          if (typeof args.problem === 'string') patch.problem = args.problem;
          if (typeof args.agency === 'string') patch.agency = args.agency.toUpperCase();
          if (typeof args.status === 'string') patch.status = args.status;
          if (typeof args.ageBucket === 'string') patch.ageBucket = args.ageBucket;
          if (typeof args.day === 'string') patch.day = args.day;
          if (typeof args.search === 'string') patch.search = args.search;
          setFilterPatch(patch);
          setActiveTab('viz');
          summaries.push(`Applied filters (${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')})`);
        } else if (name === 'clearFilters') {
          clearFilters();
          summaries.push('Cleared all filters');
        } else if (name === 'navigateToTab') {
          const tab = String(args.tab || 'brief') as DashboardTab;
          if (['brief', 'viz', 'compare', 'anomalies'].includes(tab)) {
            setActiveTab(tab);
          }
          if (typeof args.chart === 'string' && ['boroughs', 'timeline', 'heatmap', 'problems'].includes(args.chart)) {
            setActiveChart(args.chart as ChartView);
          }
          summaries.push(`Navigated to ${tab}${args.chart ? ` (${args.chart})` : ''}`);
        } else if (name === 'inspectRequest' && typeof args.uniqueKey === 'string') {
          const cleanKey = args.uniqueKey.replace(/^#/, '');
          focusRequestRow(cleanKey, true);
          summaries.push(`Focused request #${cleanKey}`);
        } else if (name === 'exportCSV') {
          exportFilteredCsv(typeof args.filenamePrefix === 'string' ? args.filenamePrefix : 'nyc311_copilot');
          summaries.push('Exported filtered CSV');
        }
      }
      return summaries;
    },
    [setFilterPatch, clearFilters, setActiveTab, setActiveChart, focusRequestRow, exportFilteredCsv]
  );

  const sendMessage = useCallback(
    async (promptText: string) => {
      const trimmed = promptText.trim();
      if (!trimmed || streaming) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
      };
      const assistantId = `m-${Date.now() + 1}`;
      const historyForApi = [...messages, userMsg].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: 'model', text: '' },
      ]);
      setInput('');
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/copilot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi,
            contextSummary: buildContextSummary(),
            thinkingDepth,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({ error: 'Copilot request failed.' }));
          throw new Error(errJson.error || `HTTP ${res.status}`);
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('No response stream available.');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const part of parts) {
            const line = part.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            const evt = JSON.parse(jsonStr) as {
              type: string;
              text?: string;
              calls?: Array<{ name?: string; args?: Record<string, unknown> }>;
              message?: string;
            };

            if (evt.type === 'delta' && evt.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, text: m.text + evt.text } : m
                )
              );
            } else if (evt.type === 'tool_calls' && evt.calls) {
              const actions = executeToolCalls(evt.calls);
              if (actions.length > 0) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, toolActions: [...(m.toolActions || []), ...actions] }
                      : m
                  )
                );
              }
            } else if (evt.type === 'error') {
              throw new Error(evt.message || 'Copilot stream error');
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, text: m.text || 'Cancelled.' }
                : m
            )
          );
        } else {
          const errMsg = err instanceof Error ? err.message : 'Unable to reach AI Analyst.';
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, text: errMsg, error: true }
                : m
            )
          );
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [streaming, messages, buildContextSummary, thinkingDepth, executeToolCalls]
  );

  // Handle queued prompts (e.g. clicking "Explain" on an anomaly)
  useEffect(() => {
    if (copilotOpen && copilotPromptQueue && !streaming) {
      const q = copilotPromptQueue;
      consumeCopilotPrompt();
      void sendMessage(q);
    }
  }, [copilotOpen, copilotPromptQueue, streaming, consumeCopilotPrompt, sendMessage]);

  if (!copilotOpen) return null;

  const contextLabel = `${
    filters.borough !== 'ALL' ? formatBoroughName(filters.borough) : 'All Boroughs'
  } · ${filters.problem !== 'ALL' ? filters.problem : 'All Problems'} · ${filteredRequests.length.toLocaleString()} reqs`;

  return (
    <aside
      aria-label="AI Analyst Copilot"
      className="fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] bg-white dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 shadow-[0_12px_32px_rgba(15,23,42,0.18)] flex flex-col"
    >
      {/* Header */}
      <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            AI Analyst Copilot
          </h2>
          <span className="text-[11px] font-mono text-slate-400">⌘K</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="Copilot settings"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 focus-ring cursor-pointer"
          >
            <Settings2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMessages([])}
            aria-label="Clear conversation"
            title="Clear conversation"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 focus-ring cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCopilotOpen(false)}
            aria-label="Close AI Analyst"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 focus-ring cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Context Bar */}
      <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
        Analyzing: {contextLabel}
      </div>

      {/* Settings panel */}
      {settingsOpen && (
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-700 dark:text-slate-200">Reasoning Mode</span>
            <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden">
              <button
                type="button"
                onClick={() => setThinkingDepth('fast')}
                className={`px-2.5 py-1 text-[11px] cursor-pointer ${
                  thinkingDepth === 'fast'
                    ? 'bg-teal-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Fast
              </button>
              <button
                type="button"
                onClick={() => setThinkingDepth('deep')}
                className={`px-2.5 py-1 text-[11px] cursor-pointer ${
                  thinkingDepth === 'deep'
                    ? 'bg-teal-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Thorough
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Powered by server-side Gemini 4 Hydrogen with live dashboard tool calling. Your raw CSV stays in this browser.
          </p>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <p className="leading-relaxed">
              Ask about borough divergence, overdue cases, or anomalies. I can also filter the dashboard, inspect specific Unique Keys, or export slices.
            </p>
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Suggested analyst checks
              </div>
              <div className="flex flex-col gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => void sendMessage(qp.prompt)}
                    className="text-left px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg p-3 ${
                m.role === 'user'
                  ? 'bg-slate-100 dark:bg-slate-700/70 text-slate-900 dark:text-slate-100 ml-6'
                  : m.error
                  ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
                  : 'bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {m.role === 'user' ? 'Analyst' : 'Copilot'}
                </span>
                {m.role === 'model' && m.text && !m.error && (
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(m.text);
                      showToast('Copied analyst response');
                    }}
                    aria-label="Copy response"
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                )}
              </div>

              {m.toolActions && m.toolActions.length > 0 && (
                <div className="mb-2 pb-1.5 border-b border-slate-100 dark:border-slate-700 space-y-0.5 text-[11px] font-mono text-teal-700 dark:text-teal-400">
                  {m.toolActions.map((act, i) => (
                    <div key={i}>↳ {act}</div>
                  ))}
                </div>
              )}

              {m.text ? (
                renderSafeMarkdown(m.text, (keyId) => focusRequestRow(keyId, true))
              ) : (
                <div className="text-xs text-slate-400 animate-pulse">Analyzing extract...</div>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Chips when conversation active */}
      {messages.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-700/70 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              disabled={streaming}
              onClick={() => void sendMessage(qp.prompt)}
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {qp.label}
            </button>
          ))}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={copilotInputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            placeholder="Ask about spikes, backlog IDs, or filter..."
            aria-label="Ask AI Analyst"
            className="flex-1 resize-none rounded-lg px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-ring"
          />

          {streaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label="Stop response"
              className="h-9 px-3 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="h-9 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 text-white text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
