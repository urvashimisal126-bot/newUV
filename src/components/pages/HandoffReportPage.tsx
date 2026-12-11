import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Clock,
  Copy,
  Download,
  FileText,
  RotateCcw,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { buildShiftHandoffReport, exportHandoffPdf, formatBoroughLabel } from '../../lib/analytics';
import { formatSnapshotDateTime } from '../../lib/dates';

export function HandoffReportPage() {
  const {
    report,
    filteredRecords,
    boroughRows,
    categoryRows,
    agedRecords,
    recommendations,
    analysisRefTs,
    exportFilteredCsv,
    inspectRecordsWithFilter,
    showToast,
  } = useReview();

  const [draftText, setDraftText] = useState('');
  const [aiPolishing, setAiPolishing] = useState(false);

  const regenerate = useCallback(() => {
    if (!report) return;
    const text = buildShiftHandoffReport({
      report,
      records: filteredRecords,
      boroughRows,
      categoryRows,
      agedRecords,
      recommendations,
      refTs: analysisRefTs,
    });
    setDraftText(text);
  }, [report, filteredRecords, boroughRows, categoryRows, agedRecords, recommendations, analysisRefTs]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const shiftOverview = useMemo(() => {
    const open = filteredRecords.filter((r) => r.statusGroup === 'open').length;
    const closed = filteredRecords.filter((r) => r.statusGroup === 'closed').length;
    const unknown = filteredRecords.filter((r) => r.statusGroup === 'unknown').length;
    const known = open + closed;
    return {
      total: filteredRecords.length,
      open,
      closed,
      unknown,
      openPct: known > 0 ? `${((open / known) * 100).toFixed(1)}%` : 'N/A',
    };
  }, [filteredRecords]);

  const handlePolishWithAi = async () => {
    if (!draftText.trim() || aiPolishing) return;
    setAiPolishing(true);
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            {
              role: 'user',
              text: 'Rewrite this verified shift handoff report into crisp executive bullet points for the incoming morning desk team. Keep every number, Unique ID, data quality warning, and sample limitation verbatim—do not invent or extrapolate any figures.',
            },
          ],
          contextSummary: draftText,
          thinkingDepth: 'fast',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'AI summary unavailable.' }));
        showToast(err.error || 'AI summary unavailable; deterministic report remains ready.', 'error');
        return;
      }
      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buf = '';
      let acc = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop() || '';
        for (const p of parts) {
          const line = p.trim();
          if (!line.startsWith('data:')) continue;
          const evt = JSON.parse(line.slice(5).trim()) as {
            type: string;
            text?: string;
            message?: string;
          };
          if (evt.type === 'delta' && evt.text) {
            acc += evt.text;
          } else if (evt.type === 'error') {
            showToast(evt.message || 'AI summary error', 'error');
          }
        }
      }
      if (acc.trim()) {
        setDraftText(acc.trim());
        showToast('Polished report narrative using verified statistics');
      }
    } catch {
      showToast('AI summary unavailable; deterministic report remains ready.', 'error');
    } finally {
      setAiPolishing(false);
    }
  };

  if (!report) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-[#E7EAF2] text-center text-sm text-slate-600">
        Upload or load a dataset to generate a Shift Handoff Report.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
            Shift Handoff Operations Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Structured, sample-scoped morning review briefing ready for incoming desk teams and PDF/CSV export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              regenerate();
              showToast('Regenerated deterministic report from active view');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101B35] bg-white border border-[#E7EAF2] hover:bg-slate-50 rounded-xl cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#4263EB]" />
            <span>Generate Summary</span>
          </button>

          <button
            type="button"
            onClick={() => void handlePolishWithAi()}
            disabled={aiPolishing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>{aiPolishing ? 'Polishing...' : 'AI Narrative Polish'}</span>
          </button>

          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={() => exportFilteredCsv('311_handoff_supporting_records')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101B35] bg-white border border-[#E7EAF2] hover:bg-slate-50 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Export Supporting CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportHandoffPdf(draftText);
              showToast('Exported Shift Handoff Report PDF');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4263EB] hover:bg-[#3654D1] rounded-xl cursor-pointer transition-colors shadow-[0_4px_12px_rgba(66,99,235,0.28)]"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Shift Overview Banner */}
      <section className="p-6 rounded-2xl bg-[#101B35] text-white shadow-[0_4px_16px_rgba(16,27,53,0.12)] grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <div className="text-[11px] text-[#67D5E5]">Shift Overview · Source</div>
          <div className="mt-1 font-mono text-xs font-semibold truncate">{report.fileName}</div>
          <div className="mt-0.5 text-[11px] text-slate-300">
            Ref: {analysisRefTs !== null ? formatSnapshotDateTime(analysisRefTs) : 'Unavailable'}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-300">Records in View</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {shiftOverview.total.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400">
            {report.distinctDays.length} sampled date(s)
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-300">Open / Pending Rate</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
            {shiftOverview.openPct}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {shiftOverview.open.toLocaleString()} open · {shiftOverview.closed.toLocaleString()} closed
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-300">Flagged Review Items</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#67D5E5]">
            {recommendations.length}
          </div>
          <div className="text-[11px] text-slate-400">
            {shiftOverview.unknown.toLocaleString()} unknown status
          </div>
        </div>
      </section>

      {/* Structured Operations Report Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center gap-2 text-[#101B35]">
            <Scale className="w-4 h-4 text-[#4263EB]" />
            <h2 className="font-display text-sm font-bold">Borough Comparison Highlights</h2>
          </div>
          <div className="divide-y divide-[#E7EAF2] text-xs">
            {boroughRows.slice(0, 6).map((b) => (
              <div key={b.borough} className="py-2 flex items-center justify-between gap-2">
                <span className="font-semibold text-[#101B35]">{formatBoroughLabel(b.borough)}</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {b.totalRequests.toLocaleString()} ({b.sharePct.toFixed(1)}%) ·{' '}
                  <strong className="text-amber-700">
                    {b.openPct !== null ? `${b.openPct.toFixed(1)}% open` : 'N/A'}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center gap-2 text-[#101B35]">
            <Clock className="w-4 h-4 text-red-600" />
            <h2 className="font-display text-sm font-bold">Oldest Unresolved Requests (Top 5)</h2>
          </div>
          {agedRecords.length === 0 ? (
            <p className="text-xs text-slate-500">No open requests with valid timestamps in view.</p>
          ) : (
            <div className="divide-y divide-[#E7EAF2] text-xs">
              {agedRecords.slice(0, 5).map((a) => (
                <div key={a.record.uniqueId} className="py-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      inspectRecordsWithFilter({ statusGroup: 'open' }, a.record.uniqueId)
                    }
                    className="font-mono font-semibold text-[#4263EB] hover:underline cursor-pointer truncate"
                  >
                    #{a.record.uniqueId} · {formatBoroughLabel(a.record.borough)}
                  </button>
                  <span className="font-mono tabular-nums font-semibold text-red-700 shrink-0">
                    {a.ageDays.toFixed(1)}d
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center gap-2 text-[#101B35]">
            <CheckSquare className="w-4 h-4 text-[#14B8A6]" />
            <h2 className="font-display text-sm font-bold">Recommended Review Items &amp; Findings</h2>
          </div>
          <ul className="space-y-2 text-xs text-slate-700">
            {recommendations.map((rec) => (
              <li key={rec.id} className="flex items-start justify-between gap-2">
                <span>
                  <strong className="text-[#101B35]">{rec.title}</strong>
                </span>
                <span className="font-mono text-slate-500 shrink-0">
                  {rec.supportingCount.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center gap-2 text-[#101B35]">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <h2 className="font-display text-sm font-bold">Data Quality Warnings &amp; Limitations</h2>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600">
            {report.warnings.map((w, i) => (
              <li key={i} className="flex items-start gap-1.5 text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                <span>{w}</span>
              </li>
            ))}
            <li className="pt-1 text-slate-500">
              • Sampled extract covers {report.distinctDays.length} selected date(s) only; not citywide population totals.
            </li>
            <li className="text-slate-500">
              • Street addresses &amp; coordinates omitted when absent from the uploaded file.
            </li>
          </ul>
        </section>
      </div>

      {/* Editable Report Document Surface */}
      <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="handoff-editor" className="text-xs font-bold text-[#101B35]">
            Editable Shift Handoff Document (All 9 sections · Included in PDF Export)
          </label>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draftText);
                showToast('Copied shift handoff text');
              } catch {
                showToast('Clipboard blocked by browser; select text below and copy manually', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#101B35] bg-[#F5F7FC] border border-[#E7EAF2] hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Text</span>
          </button>
        </div>
        <textarea
          id="handoff-editor"
          rows={20}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          className="w-full p-4 rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] font-mono text-xs leading-relaxed text-[#101B35] focus-ring"
        />
      </section>
    </div>
  );
}
