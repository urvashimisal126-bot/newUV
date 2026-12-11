import React, { useRef } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Download,
  FileText,
  Info,
  Share2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { formatHours, formatShortDay, formatSnapshotDateTime } from '../lib/dates';
import { formatBoroughName } from '../lib/stats';

export function MorningBrief() {
  const {
    requests,
    meta,
    allKpis,
    boroughStats,
    insights,
    anomalies,
    setFilterPatch,
    clearFilters,
    setActiveTab,
    setActiveChart,
    focusRequestRow,
    exportFilteredCsv,
    setHandoffOpen,
    loadCsvText,
    showToast,
  } = useOperations();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const topVolumeBorough = boroughStats[0];
  const topAgingBorough = [...boroughStats].sort((a, b) => b.overdue48Count - a.overdue48Count)[0];

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Copied shareable brief URL to clipboard');
    } catch {
      showToast('Share URL is active in your browser address bar');
    }
  };

  const handleUploadNew = async (file: File) => {
    const text = await file.text();
    const ok = await loadCsvText(text, file.name);
    if (ok) showToast(`Loaded extract "${file.name}"`);
  };

  // Sparkline points for total requests KPI
  const sparkPoints = (() => {
    const pts = allKpis.dailyCounts;
    if (pts.length === 0) return '';
    const max = Math.max(...pts.map((p) => p.count), 1);
    const min = Math.min(...pts.map((p) => p.count), 0);
    const span = Math.max(max - min, 1);
    return pts
      .map((p, i) => {
        const x = pts.length === 1 ? 44 : (i / (pts.length - 1)) * 88;
        const y = 26 - ((p.count - min) / span) * 20;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const gaugeRadius = 18;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeDash = (Math.min(100, allKpis.openRatePct) / 100) * gaugeCirc;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Morning Brief
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500 dark:text-slate-400">
            {meta ? (
              <>
                <span className="font-mono">{meta.fileName}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{meta.dayCount}-day slice</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>As of {formatSnapshotDateTime(meta.snapshotTs)}</span>
              </>
            ) : (
              'Loading extract...'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadNew(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Load Extract</span>
          </button>
          <button
            type="button"
            onClick={handleShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Link</span>
          </button>
          <button
            type="button"
            onClick={() => exportFilteredCsv('nyc311_morning_brief')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setHandoffOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Shift Handoff</span>
          </button>
        </div>
      </div>

      {/* Headline Decision Card (single elevation, clean hairline border) */}
      <section
        aria-label="Operational headline"
        className="p-5 md:p-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-sm md:text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {allKpis.total.toLocaleString()} requests · {allKpis.openRatePct.toFixed(1)}% open ·{' '}
              {allKpis.overdue48Count.toLocaleString()} overdue &gt;48h · {insights.length} priority signals
            </p>
            {topVolumeBorough && topAgingBorough && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
                {topVolumeBorough.borough !== topAgingBorough.borough ? (
                  <>
                    <strong className="font-semibold text-slate-900 dark:text-slate-100">
                      Volume vs. aging split:
                    </strong>{' '}
                    {formatBoroughName(topVolumeBorough.borough)} leads raw intake (
                    <span className="font-mono tabular-nums">{topVolumeBorough.total.toLocaleString()}</span> requests),
                    while {formatBoroughName(topAgingBorough.borough)} holds the deepest unresolved backlog (
                    <span className="font-mono tabular-nums">{topAgingBorough.overdue48Count}</span> open &gt;48h).
                    Assign spike triage and backlog clearance separately.
                  </>
                ) : (
                  <>
                    {formatBoroughName(topVolumeBorough.borough)} leads both total intake (
                    <span className="font-mono tabular-nums">{topVolumeBorough.total.toLocaleString()}</span>) and
                    unresolved &gt;48h cases (
                    <span className="font-mono tabular-nums">{topAgingBorough.overdue48Count}</span>).
                  </>
                )}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              clearFilters();
              setActiveChart('heatmap');
              setActiveTab('viz');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-950/80 border border-teal-200 dark:border-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer self-start lg:self-center"
          >
            <span>Open Aging Matrix</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 3 Clickable Priority Insights */}
      <section aria-label="Priority shift insights" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
            Where to look first ({insights.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click any finding to filter matching records
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-700 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
          {insights.map((ins) => {
            const Icon =
              ins.severity === 'critical'
                ? TrendingUp
                : ins.severity === 'warning'
                ? Clock
                : AlertTriangle;
            const iconColor =
              ins.severity === 'critical'
                ? 'text-red-600 dark:text-red-400'
                : ins.severity === 'warning'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-teal-700 dark:text-teal-400';

            return (
              <div
                key={ins.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ins.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{ins.detail}</span>
                      {ins.traceKeys.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            Keys: {ins.traceKeys.slice(0, 3).map((k) => `#${k}`).join(', ')}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-7 md:pl-0">
                  <button
                    type="button"
                    onClick={() => {
                      clearFilters();
                      setFilterPatch(ins.filterPatch);
                      if (ins.targetChart) setActiveChart(ins.targetChart);
                      setActiveTab('viz');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
                  >
                    <span>{ins.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4-Card KPI Row */}
      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total + Sparkline */}
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Requests</div>
            <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {allKpis.total.toLocaleString()}
            </div>
            <div className="mt-1 text-xs tabular-nums">
              {allKpis.dayOverDayPct !== null ? (
                <span
                  className={
                    allKpis.dayOverDayPct >= 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {allKpis.dayOverDayPct >= 0 ? '▲' : '▼'} {Math.abs(allKpis.dayOverDayPct).toFixed(1)}% latest day
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">Single-day slice</span>
              )}
            </div>
          </div>
          {sparkPoints && (
            <svg width="88" height="32" viewBox="0 0 88 32" aria-hidden="true" className="shrink-0">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-teal-600 dark:text-teal-400"
                points={sparkPoints}
              />
            </svg>
          )}
        </div>

        {/* KPI 2: Median Close Time */}
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Median Close Time</div>
          <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatHours(allKpis.medianCloseHours)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Mean {formatHours(allKpis.avgCloseHours)} across {allKpis.closedCount.toLocaleString()} closed
          </div>
        </div>

        {/* KPI 3: Oldest Open Case (clickable trace!) */}
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Oldest Open Case</div>
          <div className="mt-1 font-display text-2xl font-semibold text-red-600 dark:text-red-400 tabular-nums">
            {allKpis.oldestOpen ? formatHours(allKpis.oldestOpen.ageHours) : '—'}
          </div>
          {allKpis.oldestOpen ? (
            <button
              type="button"
              onClick={() => focusRequestRow(allKpis.oldestOpen!.uniqueKey, true)}
              className="mt-1 inline-flex items-center gap-1 text-xs font-mono text-teal-700 dark:text-teal-400 hover:underline focus-ring rounded cursor-pointer"
            >
              <span>#{allKpis.oldestOpen.uniqueKey}</span>
              <span>· {formatBoroughName(allKpis.oldestOpen.borough)}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          ) : (
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">No open requests</div>
          )}
        </div>

        {/* KPI 4: Open Rate + Gauge */}
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Rate</div>
            <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {allKpis.openRatePct.toFixed(1)}%
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {allKpis.openCount.toLocaleString()} open · {allKpis.overdue48Count.toLocaleString()} &gt;48h
            </div>
          </div>
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0 -rotate-90">
            <circle
              cx="24"
              cy="24"
              r={gaugeRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              className="text-slate-200 dark:text-slate-700"
            />
            <circle
              cx="24"
              cy="24"
              r={gaugeRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeDasharray={`${gaugeDash} ${gaugeCirc}`}
              strokeLinecap="round"
              className="text-teal-600 dark:text-teal-400"
            />
          </svg>
        </div>
      </section>

      {/* Borough Triage Quick Table + Limits Disclosure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Borough Intake vs. Unresolved Aging
            </h2>
            <button
              type="button"
              onClick={() => {
                clearFilters();
                setActiveChart('boroughs');
                setActiveTab('viz');
              }}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Compare normalized rates
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Borough</th>
                  <th className="py-2 px-3 font-medium text-right">Requests</th>
                  <th className="py-2 px-3 font-medium text-right">Per 100k</th>
                  <th className="py-2 px-3 font-medium text-right">Open</th>
                  <th className="py-2 pl-3 font-medium text-right">&gt;48h Backlog</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {boroughStats.map((b) => (
                  <tr
                    key={b.borough}
                    onClick={() => {
                      clearFilters();
                      setFilterPatch({ borough: b.borough });
                      setActiveChart('boroughs');
                      setActiveTab('viz');
                    }}
                    className="hover:bg-slate-50 dark:hover:bg-slate-700/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">
                      {formatBoroughName(b.borough)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {b.total.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {b.per100k.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {b.openCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium">
                      <span
                        className={
                          b.overdue48Count >= 20
                            ? 'text-red-600 dark:text-red-400'
                            : b.overdue48Count > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {b.overdue48Count}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Limits & Next Steps Box */}
        <section className="lg:col-span-5 p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <Info className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <h2 className="font-display text-sm font-semibold">
                Comparison Limits &amp; Next Verification
              </h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 list-disc pl-4">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Early {meta?.dayCount || 4}-day slice:</strong>{' '}
                Day-over-day spike alerts ({anomalies.length} detected) compare the final day ({allKpis.dailyCounts.length > 0 ? formatShortDay(allKpis.dailyCounts[allKpis.dailyCounts.length - 1].dayKey) : '—'}) against the prior {Math.max(1, (meta?.dayCount || 4) - 1)} days, not a full 28-day weekday baseline.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Agency SLA differences:</strong>{' '}
                NYPD noise tickets close within hours, whereas HPD housing and DOHMH rodent inspections remain open through multi-day site visits.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Population denominator:</strong>{' '}
                Per-100k figures use 2020 Census residents and omit commuter/visitor volume in Midtown &amp; Downtown.
              </li>
            </ul>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Next: cross-check spikes or inspect overdue keys
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('anomalies')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Review {anomalies.length} anomalies →
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
