import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Loader2, MessageCircle, Send, Trash2, User, X } from 'lucide-react';
import { useReview } from '../context/ReviewContext';
import { formatBoroughLabel } from '../lib/analytics';

interface ChatEntry {
  id: string;
  role: 'user' | 'model';
  text: string;
}

const STARTER_PROMPTS = [
  'Which borough has the highest open rate?',
  'What are the oldest unresolved requests?',
  'Summarize the current dashboard view',
  'Which complaint categories have the most open cases?',
];

export function DashboardChatbot() {
  const {
    activePage,
    report,
    records,
    filteredRecords,
    boroughRows,
    categoryRows,
    agedRecords,
    recommendations,
    filters,
  } = useReview();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const dashboardContext = useMemo(() => {
    if (!report) return 'No dataset loaded yet.';

    const openCount = filteredRecords.filter((r) => r.statusGroup === 'open').length;
    const closedCount = filteredRecords.filter((r) => r.statusGroup === 'closed').length;
    const unknownCount = filteredRecords.filter((r) => r.statusGroup === 'unknown').length;
    const known = openCount + closedCount;
    const openRate = known > 0 ? `${((openCount / known) * 100).toFixed(1)}%` : 'N/A';

    const activeFilters = [
      filters.borough !== 'ALL' ? `borough=${filters.borough}` : null,
      filters.category !== 'ALL' ? `category=${filters.category}` : null,
      filters.statusGroup !== 'ALL' ? `status=${filters.statusGroup}` : null,
      filters.rawComplaintType !== 'ALL' ? `problem=${filters.rawComplaintType}` : null,
      filters.dateFrom ? `from=${filters.dateFrom}` : null,
      filters.dateTo ? `to=${filters.dateTo}` : null,
      filters.search ? `search="${filters.search}"` : null,
    ].filter(Boolean);

    const boroughLines = boroughRows
      .map(
        (b) =>
          `- ${formatBoroughLabel(b.borough)}: ${b.totalRequests} total (${b.sharePct.toFixed(1)}% share), ${b.openCount} open, ${b.closedCount} closed, openRate=${b.openPct !== null ? `${b.openPct.toFixed(1)}%` : 'N/A'}${b.oldestOpenAgeDays !== null ? `, oldestOpen=${b.oldestOpenAgeDays.toFixed(1)}d (#${b.oldestOpenId})` : ''}`
      )
      .join('\n');

    const categoryLines = categoryRows
      .slice(0, 10)
      .map(
        (c) =>
          `- ${c.category}: ${c.total} total (${c.sharePct.toFixed(1)}%), ${c.openCount} open, openRate=${c.openPct !== null ? `${c.openPct.toFixed(1)}%` : 'N/A'}`
      )
      .join('\n');

    const agingLines = agedRecords
      .slice(0, 8)
      .map(
        (a) =>
          `- #${a.record.uniqueId} | ${formatBoroughLabel(a.record.borough)} | ${a.record.complaintTypeRaw} (${a.record.category}) | ${a.ageDays.toFixed(1)} days (${a.ageBucket}) | status=${a.record.statusRaw}`
      )
      .join('\n');

    const recLines = recommendations
      .map(
        (r) =>
          `- [${r.ruleLabel}] ${r.title} (${r.supportingCount} records): ${r.explanation} | sampleIds: ${r.sampleIds.slice(0, 4).map((id) => `#${id}`).join(', ')}`
      )
      .join('\n');

    const sampleRows = filteredRecords
      .slice(0, 12)
      .map(
        (r) =>
          `#${r.uniqueId} | ${r.createdDateRaw} | ${formatBoroughLabel(r.borough)} | ${r.complaintTypeRaw} | ${r.agency} | ${r.statusRaw}`
      )
      .join('\n');

    return [
      `Active Page: ${activePage}`,
      `Dataset: ${report.fileName} (${records.length} total valid records, ${filteredRecords.length} in current filtered view)`,
      `Sampled Dates (${report.distinctDays.length}): ${report.distinctDays.join(', ')}`,
      `Status Summary (filtered): ${openCount} open, ${closedCount} closed, ${unknownCount} unknown (Open rate among known: ${openRate})`,
      `Active Filters: ${activeFilters.length > 0 ? activeFilters.join(', ') : 'None (showing full dataset)'}`,
      '',
      'Borough Breakdown:',
      boroughLines || 'None',
      '',
      'Top Complaint Categories:',
      categoryLines || 'None',
      '',
      `Oldest Unresolved Requests (${agedRecords.length} total open with valid dates):`,
      agingLines || 'None',
      '',
      'Priority Review Recommendations:',
      recLines || 'None',
      '',
      'Data Quality Warnings:',
      report.warnings.length > 0 ? report.warnings.map((w) => `- ${w}`).join('\n') : 'None',
      '',
      'Sample Filtered Records:',
      sampleRows || 'None',
    ].join('\n');
  }, [
    activePage,
    agedRecords,
    boroughRows,
    categoryRows,
    filteredRecords,
    filters,
    recommendations,
    records.length,
    report,
  ]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    const userMsg: ChatEntry = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          dashboardContext,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setErrorMsg(data.error || 'Failed to get response from dashboard assistant.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-m`,
          role: 'model',
          text: data.reply!,
        },
      ]);
    } catch {
      setErrorMsg('Network error while contacting the dashboard assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Dashboard Chatbot"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#4263EB] hover:bg-[#3654D1] text-white text-xs font-semibold shadow-[0_8px_24px_rgba(66,99,235,0.35)] transition-transform hover:scale-[1.02] cursor-pointer focus-ring"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Ask Dashboard</span>
        </button>
      )}

      {open && (
        <aside
          role="dialog"
          aria-label="UVLens Dashboard Chatbot"
          className="fixed bottom-5 right-5 z-50 w-[390px] max-w-[calc(100vw-2rem)] h-[540px] max-h-[calc(100vh-3rem)] rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_16px_48px_rgba(16,27,53,0.2)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#101B35] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4263EB] to-[#14B8A6] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-bold truncate">Dashboard Assistant</div>
                <div className="text-[10px] text-[#67D5E5] truncate">
                  {report
                    ? `${filteredRecords.length.toLocaleString()} records in view`
                    : 'Ready to answer'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setErrorMsg(null);
                  }}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close chatbot"
                aria-label="Close chatbot"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F7FC]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-white border border-[#E7EAF2] text-xs text-slate-600 leading-relaxed">
                  Ask me anything about your loaded NYC 311 dataset—borough backlog rates, oldest
                  unresolved requests, category trends, priority rules, or dashboard metrics.
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 px-1">
                    Suggested questions
                  </div>
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#E7EAF2] hover:border-[#4263EB]/40 hover:bg-indigo-50/40 text-xs text-[#101B35] font-medium transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'model' && (
                    <div className="w-6 h-6 rounded-lg bg-[#4263EB]/10 text-[#4263EB] flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#4263EB] text-white rounded-br-sm'
                        : 'bg-white border border-[#E7EAF2] text-[#101B35] rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4263EB]" />
                <span>Analyzing dashboard data...</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 bg-white border-t border-[#E7EAF2] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about boroughs, aging, categories..."
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2] text-xs text-[#101B35] placeholder:text-slate-400 focus:outline-none focus:border-[#4263EB]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="p-2 rounded-xl bg-[#4263EB] hover:bg-[#3654D1] text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
