import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, Clock, Info, RotateCcw, X } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { formatBoroughLabel } from '../../lib/analytics';
import { formatTimestampCompact, toDayKey } from '../../lib/dates';
import type { AgeBucket } from '../../types/dataset';
import { GlobalFilterBar } from '../GlobalFilterBar';
import { AgeBadge, CategoryBadge, StatusBadge, formatAgeBucketLabel } from '../ui/CivicUI';

const AGE_BUCKETS: { raw: AgeBucket; label: string; color: string }[] = [
  { raw: '0-2 days', label: '0–2 days', color: '#5B8DEF' },
  { raw: '3-7 days', label: '3–7 days', color: '#4263EB' },
  { raw: '8-14 days', label: '8–14 days', color: '#F59E0B' },
  { raw: '15-30 days', label: '15–30 days', color: '#EA580C' },
  { raw: 'More than 30 days', label: '30+ days', color: '#DC2626' },
];

export function AgingPage() {
  const {
    report,
    filteredRecords,
    agedRecords,
    analysisDateStr,
    setAnalysisDateStr,
    analysisRefTs,
    filterOptions,
    inspectRecordsWithFilter,
    setActivePage,
  } = useReview();

  const [selectedBucket, setSelectedBucket] = useState<AgeBucket | null>(null);

  const bucketData = useMemo(() => {
    const counts = new Map<AgeBucket, number>(AGE_BUCKETS.map((b) => [b.raw, 0]));
    for (const item of agedRecords) {
      counts.set(item.ageBucket, (counts.get(item.ageBucket) || 0) + 1);
    }
    return AGE_BUCKETS.map((b) => ({
      rawBucket: b.raw,
      bucket: b.label,
      count: counts.get(b.raw) || 0,
      color: b.color,
    }));
  }, [agedRecords]);

  const postCutoffOpenCount = useMemo(() => {
    if (analysisRefTs === null) return 0;
    return filteredRecords.filter(
      (r) => r.statusGroup === 'open' && r.createdTs !== null && r.createdTs > analysisRefTs
    ).length;
  }, [filteredRecords, analysisRefTs]);

  const visibleAgedRecords = useMemo(
    () =>
      selectedBucket
        ? agedRecords.filter((item) => item.ageBucket === selectedBucket)
        : agedRecords,
    [agedRecords, selectedBucket]
  );

  const boroughAging = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const item of agedRecords) {
      const arr = m.get(item.record.borough) || [];
      arr.push(item.ageDays);
      m.set(item.record.borough, arr);
    }
    return Array.from(m.entries())
      .map(([borough, ages]) => {
        const sorted = [...ages].sort((a, b) => a - b);
        const med = sorted[Math.floor(sorted.length / 2)];
        const over7 = ages.filter((d) => d > 7).length;
        return {
          borough,
          openCount: ages.length,
          medianDays: med,
          maxDays: sorted[sorted.length - 1],
          over7Count: over7,
        };
      })
      .sort((a, b) => b.maxDays - a.maxDays);
  }, [agedRecords]);

  const categoryAging = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const item of agedRecords) {
      const arr = m.get(item.record.category) || [];
      arr.push(item.ageDays);
      m.set(item.record.category, arr);
    }
    return Array.from(m.entries())
      .map(([category, ages]) => {
        const sorted = [...ages].sort((a, b) => a - b);
        const med = sorted[Math.floor(sorted.length / 2)];
        const over7 = ages.filter((d) => d > 7).length;
        return {
          category,
          openCount: ages.length,
          medianDays: med,
          maxDays: sorted[sorted.length - 1],
          over7Count: over7,
        };
      })
      .sort((a, b) => b.maxDays - a.maxDays);
  }, [agedRecords]);

  if (report && !report.featureAvailability.agingAnalysis) {
    return (
      <div className="p-8 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
        <h2 className="font-display text-base font-bold text-[#101B35]">
          Aging Request Analysis Disabled
        </h2>
        <p className="text-sm text-slate-600">
          Aging calculations require both Created Date and Status columns. Verify mappings in Column Mapping &amp; Validation.
        </p>
        <button
          type="button"
          onClick={() => setActivePage('validation')}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#4263EB] rounded-xl cursor-pointer"
        >
          Open Column Mapping
        </button>
      </div>
    );
  }

  const latestDay = report?.maxCreatedTs ? toDayKey(report.maxCreatedTs) : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
          Aging Requests Operational Review
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Surface older unresolved requests relative to your selected reference date without making unverified SLA overdue claims.
        </p>
      </div>

      <GlobalFilterBar />

      {/* Reference Analysis Date Selector & Methodology Note */}
      <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 text-xs text-slate-600">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#4263EB] flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div className="leading-relaxed">
            <span className="font-semibold text-[#101B35]">Aging calculation basis:</span>{' '}
            Includes only requests with confirmed Open/Pending status created on or before the analysis
            reference timestamp. Unknown statuses are excluded. Requests are sorted oldest-first by elapsed
            days and are <strong>not</strong> marked overdue because no municipal SLA deadline is present.
            {postCutoffOpenCount > 0 && (
              <span className="ml-1 font-semibold text-amber-800">
                ({postCutoffOpenCount.toLocaleString()} open record(s) created after this reference date are excluded.)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Calendar className="w-4 h-4 text-[#4263EB]" />
          <label htmlFor="analysis-ref-date" className="text-xs font-semibold text-[#101B35] whitespace-nowrap">
            Reference Date
          </label>
          <input
            id="analysis-ref-date"
            type="date"
            min={filterOptions.minDay}
            value={analysisDateStr}
            onChange={(e) => setAnalysisDateStr(e.target.value)}
            className="h-9 px-3 text-xs font-mono rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring"
          />
          {latestDay && analysisDateStr !== latestDay && (
            <button
              type="button"
              onClick={() => setAnalysisDateStr(latestDay)}
              className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-[#4263EB] bg-indigo-50 hover:bg-indigo-100 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Latest</span>
            </button>
          )}
        </div>
      </section>

      {/* Age Bucket Summary Strip */}
      <section aria-label="Age group summary" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {bucketData.map((b) => {
          const active = selectedBucket === b.rawBucket;
          return (
            <button
              key={b.rawBucket}
              type="button"
              onClick={() =>
                setSelectedBucket((prev) => (prev === b.rawBucket ? null : b.rawBucket))
              }
              className={`text-left p-4 rounded-2xl border transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-[#101B35] text-white border-[#101B35] shadow-[0_6px_16px_rgba(16,27,53,0.16)]'
                  : 'bg-white text-[#101B35] border-[#E7EAF2] hover:border-[#4263EB]/40 shadow-[0_1px_3px_rgba(16,27,53,0.04)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${active ? 'text-[#67D5E5]' : 'text-slate-600'}`}>
                  {b.bucket}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: b.color }}
                />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                {b.count.toLocaleString()}
              </div>
              <div className={`mt-1 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                {active ? 'Click to clear filter' : 'Click to filter table'}
              </div>
            </button>
          );
        })}
      </section>

      {/* Age Group Distribution Chart */}
      <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#101B35]">
              Unresolved Requests by Age Group ({agedRecords.length.toLocaleString()} open records)
            </h2>
            <p className="text-xs text-slate-500">
              Click any bar or card above to isolate records in that age bracket
            </p>
          </div>
          {analysisRefTs !== null && (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500">
              <Clock className="w-3.5 h-3.5 text-[#4263EB]" />
              Ref: {formatTimestampCompact(analysisRefTs)}
            </span>
          )}
        </div>
        <div className="h-64 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bucketData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
              <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: '1px solid #E7EAF2', fontSize: 12 }}
              />
              <Bar
                dataKey="count"
                name="Open Requests"
                radius={[6, 6, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const payload = (entry as { payload?: { rawBucket?: AgeBucket } })?.payload;
                  if (payload?.rawBucket) {
                    setSelectedBucket((prev) =>
                      prev === payload.rawBucket ? null : payload.rawBucket || null
                    );
                  }
                }}
              >
                {bucketData.map((b) => (
                  <Cell key={b.bucket} fill={b.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Borough-wise & Category-wise Aging Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7EAF2]">
            <h3 className="font-display text-sm font-bold text-[#101B35]">
              Borough-Wise Aging Comparison
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F5F7FC] border-b border-[#E7EAF2] text-slate-600">
                <tr>
                  <th className="py-2.5 pl-5 pr-2 font-semibold">Borough</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Open</th>
                  <th className="py-2.5 px-2 font-semibold text-right">&gt;7 Days</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Median Age</th>
                  <th className="py-2.5 pl-2 pr-5 font-semibold text-right">Max Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF2]">
                {boroughAging.map((b) => (
                  <tr
                    key={b.borough}
                    onClick={() =>
                      inspectRecordsWithFilter({ borough: b.borough, statusGroup: 'open' })
                    }
                    className="hover:bg-[#F5F7FC] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pl-5 pr-2 font-semibold text-[#101B35]">
                      {formatBoroughLabel(b.borough)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {b.openCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-medium text-amber-700">
                      {b.over7Count.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {b.medianDays.toFixed(1)}d
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right font-mono tabular-nums font-bold text-red-700">
                      {b.maxDays.toFixed(1)}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7EAF2]">
            <h3 className="font-display text-sm font-bold text-[#101B35]">
              Category-Wise Aging Comparison
            </h3>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#F5F7FC] border-b border-[#E7EAF2] text-slate-600">
                <tr>
                  <th className="py-2.5 pl-5 pr-2 font-semibold">Category</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Open</th>
                  <th className="py-2.5 px-2 font-semibold text-right">&gt;7 Days</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Median Age</th>
                  <th className="py-2.5 pl-2 pr-5 font-semibold text-right">Max Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF2]">
                {categoryAging.map((c) => (
                  <tr
                    key={c.category}
                    onClick={() =>
                      inspectRecordsWithFilter({ category: c.category, statusGroup: 'open' })
                    }
                    className="hover:bg-[#F5F7FC] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pl-5 pr-2 font-medium text-[#101B35]">{c.category}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {c.openCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-medium text-amber-700">
                      {c.over7Count.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {c.medianDays.toFixed(1)}d
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right font-mono tabular-nums font-bold text-red-700">
                      {c.maxDays.toFixed(1)}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Oldest Unresolved Requests Table */}
      <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7EAF2] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h3 className="font-display text-sm font-bold text-[#101B35]">
              Oldest Unresolved Requests (Sorted Oldest First)
            </h3>
            {selectedBucket && (
              <button
                type="button"
                onClick={() => setSelectedBucket(null)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 text-[#4263EB] border border-indigo-200 text-xs font-semibold cursor-pointer"
              >
                <span>{formatAgeBucketLabel(selectedBucket)}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <span className="text-xs text-slate-500">
            Showing {Math.min(100, visibleAgedRecords.length).toLocaleString()} of{' '}
            {visibleAgedRecords.length.toLocaleString()} · Click any row to trace in Evidence Explorer
          </span>
        </div>
        <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#F5F7FC] border-b border-[#E7EAF2] text-slate-600">
              <tr>
                <th className="py-3 pl-6 pr-3 font-semibold">Complaint ID</th>
                <th className="py-3 px-3 font-semibold">Borough</th>
                <th className="py-3 px-3 font-semibold">Complaint Type</th>
                <th className="py-3 px-3 font-semibold">Created Date</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-3 font-semibold">Category</th>
                <th className="py-3 pl-3 pr-6 font-semibold text-right">Age &amp; Bracket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF2]">
              {visibleAgedRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No open requests found in this age group.
                  </td>
                </tr>
              ) : (
                visibleAgedRecords.slice(0, 100).map((item) => {
                  const rowHighlight =
                    item.ageBucket === 'More than 30 days'
                      ? 'bg-red-50/35 hover:bg-red-50/70'
                      : item.ageBucket === '15-30 days' || item.ageBucket === '8-14 days'
                      ? 'bg-amber-50/25 hover:bg-amber-50/60'
                      : 'hover:bg-[#F5F7FC]';
                  return (
                    <tr
                      key={`${item.record.uniqueId}-${item.record.rowIndex}`}
                      onClick={() =>
                        inspectRecordsWithFilter({ statusGroup: 'open' }, item.record.uniqueId)
                      }
                      className={`cursor-pointer transition-colors ${rowHighlight}`}
                    >
                      <td className="py-2.5 pl-6 pr-3 font-mono text-[#4263EB] font-semibold whitespace-nowrap">
                        #{item.record.uniqueId}
                      </td>
                      <td className="py-2.5 px-3 text-[#101B35] font-medium whitespace-nowrap">
                        {formatBoroughLabel(item.record.borough)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 max-w-[190px] truncate">
                        {item.record.complaintTypeRaw || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {item.record.createdDateRaw}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge
                          statusRaw={item.record.statusRaw}
                          statusGroup={item.record.statusGroup}
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <CategoryBadge category={item.record.category} />
                      </td>
                      <td className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                        <AgeBadge bucket={item.ageBucket} ageDays={item.ageDays} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
