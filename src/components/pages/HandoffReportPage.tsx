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
} from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { buildShiftHandoffReport, exportHandoffPdf, formatBoroughLabel } from '../../lib/analytics';
import { formatSnapshotDateTime } from '../../lib/dates';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const BOROUGH_PIE_COLORS = ['#4263EB', '#14B8A6', '#F59E0B', '#EF4444', '#8B5CF6', '#64748B'];
const AGED_BAR_COLORS = ['#DC2626', '#E11D48', '#EA580C', '#D97706', '#F59E0B'];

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
  const [boroughChartMode, setBoroughChartMode] = useState<'bar' | 'pie'>('bar');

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

  const boroughVisualData = useMemo(
    () =>
      boroughRows.slice(0, 6).map((b, idx) => ({
        name: formatBoroughLabel(b.borough),
        total: b.totalRequests,
        open: b.openCount,
        closed: b.closedCount,
        sharePct: Number(b.sharePct.toFixed(1)),
        openPct: b.openPct !== null ? Number(b.openPct.toFixed(1)) : 0,
        color: BOROUGH_PIE_COLORS[idx % BOROUGH_PIE_COLORS.length],
      })),
    [boroughRows]
  );

  const oldestTop5Data = useMemo(
    () =>
      agedRecords.slice(0, 5).map((a, idx) => ({
        uniqueId: a.record.uniqueId,
        label: `#${a.record.uniqueId.slice(-6)} · ${formatBoroughLabel(a.record.borough)}`,
        fullLabel: `#${a.record.uniqueId} · ${formatBoroughLabel(a.record.borough)}`,
        problem: a.record.complaintTypeRaw,
        ageDays: Number(a.ageDays.toFixed(1)),
        color: AGED_BAR_COLORS[idx % AGED_BAR_COLORS.length],
      })),
    [agedRecords]
  );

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
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#101B35]">
              <Scale className="w-4 h-4 text-[#4263EB]" />
              <h2 className="font-display text-sm font-bold">Borough Comparison Highlights</h2>
            </div>
            <div className="inline-flex p-0.5 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
              <button
                type="button"
                onClick={() => setBoroughChartMode('bar')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  boroughChartMode === 'bar'
                    ? 'bg-white text-[#101B35] shadow-xs'
                    : 'text-slate-500 hover:text-[#101B35]'
                }`}
              >
                Bar Chart
              </button>
              <button
                type="button"
                onClick={() => setBoroughChartMode('pie')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  boroughChartMode === 'pie'
                    ? 'bg-white text-[#101B35] shadow-xs'
                    : 'text-slate-500 hover:text-[#101B35]'
                }`}
              >
                Pie Chart
              </button>
            </div>
          </div>

          <div className="h-60">
            {boroughVisualData.length === 0 ? (
              <p className="text-xs text-slate-500 py-10 text-center">No borough data in view.</p>
            ) : boroughChartMode === 'bar' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={boroughVisualData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7EAF2',
                      fontSize: 12,
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      Number(value).toLocaleString(),
                      String(name),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="closed" name="Closed" stackId="b" fill="#10B981" />
                  <Bar dataKey="open" name="Open" stackId="b" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={boroughVisualData}
                    dataKey="total"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {boroughVisualData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7EAF2',
                      fontSize: 12,
                    }}
                    formatter={(value: unknown, _name: unknown, props: { payload?: { sharePct?: number; openPct?: number } }) => [
                      `${Number(value).toLocaleString()} (${props?.payload?.sharePct ?? 0}% share · ${props?.payload?.openPct ?? 0}% open)`,
                      'Requests',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#101B35]">
              <Clock className="w-4 h-4 text-red-600" />
              <h2 className="font-display text-sm font-bold">Oldest Unresolved Requests (Top 5)</h2>
            </div>
            <span className="text-[11px] text-slate-500">Click bar or ID to inspect</span>
          </div>
          {oldestTop5Data.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">
              No open requests with valid timestamps in view.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={oldestTop5Data}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      unit="d"
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={138}
                      tick={{ fontSize: 11, fill: '#101B35' }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #E7EAF2',
                        fontSize: 12,
                      }}
                      formatter={(value: unknown, _name: unknown, props: { payload?: { fullLabel?: string; problem?: string } }) => [
                        `${value} days open (${props?.payload?.problem ?? ''})`,
                        props?.payload?.fullLabel ?? 'Request',
                      ]}
                    />
                    <Bar
                      dataKey="ageDays"
                      name="Age (days)"
                      radius={[0, 6, 6, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const payload = (entry as { payload?: { uniqueId?: string } })?.payload;
                        if (payload?.uniqueId) {
                          inspectRecordsWithFilter({ statusGroup: 'open' }, payload.uniqueId);
                        }
                      }}
                    >
                      {oldestTop5Data.map((item) => (
                        <Cell key={item.uniqueId} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E7EAF2]">
                {oldestTop5Data.map((a) => (
                  <button
                    key={a.uniqueId}
                    type="button"
                    onClick={() => inspectRecordsWithFilter({ statusGroup: 'open' }, a.uniqueId)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-[11px] font-mono font-semibold text-red-700 hover:bg-red-100 cursor-pointer transition-colors"
                  >
                    <span>#{a.uniqueId}</span>
                    <span className="text-red-500">· {a.ageDays}d</span>
                  </button>
                ))}
              </div>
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
