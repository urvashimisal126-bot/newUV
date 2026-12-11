import React, { useMemo, useState } from 'react';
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
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  UploadCloud,
  X,
} from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { formatBoroughLabel } from '../../lib/analytics';
import { formatShortDay, formatSnapshotDateTime } from '../../lib/dates';
import type { AgeBucket } from '../../types/dataset';
import { GlobalFilterBar } from '../GlobalFilterBar';
import { BoroughMapHeatmap } from '../charts/BoroughMapHeatmap';
import { AnimatedNumber, formatAgeBucketLabel, getCategoryMeta } from '../ui/CivicUI';

const AGE_BUCKETS: { raw: AgeBucket; label: string; color: string }[] = [
  { raw: '0-2 days', label: '0–2 days', color: '#5B8DEF' },
  { raw: '3-7 days', label: '3–7 days', color: '#4263EB' },
  { raw: '8-14 days', label: '8–14 days', color: '#F59E0B' },
  { raw: '15-30 days', label: '15–30 days', color: '#EA580C' },
  { raw: 'More than 30 days', label: '30+ days', color: '#DC2626' },
];

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-6 text-xs text-slate-500">
      <Layers className="w-6 h-6 text-slate-300 mb-2" />
      <p>{message}</p>
    </div>
  );
}

export function DashboardPage() {
  const {
    filteredRecords,
    report,
    lastProcessedTs,
    boroughRows,
    categoryRows,
    agedRecords,
    recommendations,
    setActivePage,
    inspectRecordsWithFilter,
  } = useReview();

  const [agingOrDatesTab, setAgingOrDatesTab] = useState<'aging' | 'dates'>('aging');
  const [notifOpen, setNotifOpen] = useState(false);

  const openCount = useMemo(
    () => filteredRecords.filter((r) => r.statusGroup === 'open').length,
    [filteredRecords]
  );
  const closedCount = useMemo(
    () => filteredRecords.filter((r) => r.statusGroup === 'closed').length,
    [filteredRecords]
  );
  const unknownCount = useMemo(
    () => filteredRecords.filter((r) => r.statusGroup === 'unknown').length,
    [filteredRecords]
  );
  const namedBoroughCount = useMemo(
    () =>
      boroughRows.filter((b) => b.borough !== 'Missing / Unspecified' && b.totalRequests > 0)
        .length,
    [boroughRows]
  );
  const filteredMissingBoroughCount = useMemo(
    () => filteredRecords.filter((r) => r.isBoroughMissing).length,
    [filteredRecords]
  );

  const knownStatusTotal = openCount + closedCount;
  const openKnownPct = knownStatusTotal > 0 ? (openCount / knownStatusTotal) * 100 : null;
  const closedKnownPct = knownStatusTotal > 0 ? (closedCount / knownStatusTotal) * 100 : null;
  const oldest = agedRecords[0] || null;

  const notifications = useMemo(() => {
    if (!report) return [];
    return [...report.warnings, ...report.featureAvailability.reasons];
  }, [report]);

  // A. Borough Request Distribution (horizontal bar)
  const boroughHorizontalData = useMemo(
    () =>
      boroughRows.map((b) => ({
        rawBorough: b.borough,
        name: formatBoroughLabel(b.borough),
        Total: b.totalRequests,
        Open: b.openCount,
        sharePct: Number(b.sharePct.toFixed(1)),
      })),
    [boroughRows]
  );

  // B. Open vs Closed (Donut)
  const statusDonutData = useMemo(() => {
    const items: { name: string; value: number; color: string; statusGroup: string }[] = [];
    if (openCount > 0) {
      items.push({ name: 'Open / Pending', value: openCount, color: '#F59E0B', statusGroup: 'open' });
    }
    if (closedCount > 0) {
      items.push({ name: 'Closed', value: closedCount, color: '#10B981', statusGroup: 'closed' });
    }
    if (unknownCount > 0) {
      items.push({ name: 'Unknown', value: unknownCount, color: '#64748B', statusGroup: 'unknown' });
    }
    return items;
  }, [openCount, closedCount, unknownCount]);

  // C. Complaint Category Analysis (color-coded bars)
  const categoryChartData = useMemo(
    () =>
      categoryRows.slice(0, 8).map((c) => ({
        category: c.category,
        shortName: c.category.length > 22 ? `${c.category.slice(0, 21)}…` : c.category,
        Total: c.total,
        Open: c.openCount,
        color: getCategoryMeta(c.category).chartColor,
      })),
    [categoryRows]
  );

  // E. Request Aging Analysis
  const agingBucketData = useMemo(() => {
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

  // Sampled Dates Volume (secondary tab inside panel E)
  const dailyData = useMemo(() => {
    const m = new Map<
      string,
      { dayKey: string; label: string; open: number; closed: number; unknown: number }
    >();
    for (const r of filteredRecords) {
      if (!r.dayKey) continue;
      const cur = m.get(r.dayKey) || {
        dayKey: r.dayKey,
        label: formatShortDay(r.dayKey),
        open: 0,
        closed: 0,
        unknown: 0,
      };
      if (r.statusGroup === 'open') cur.open++;
      else if (r.statusGroup === 'closed') cur.closed++;
      else cur.unknown++;
      m.set(r.dayKey, cur);
    }
    return Array.from(m.values()).sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  }, [filteredRecords]);

  return (
    <div className="space-y-6">
      {/* Attractive Dashboard Header */}
      <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_4px_rgba(16,27,53,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl md:text-[26px] font-bold text-[#101B35] tracking-tight">
            Good Morning, Analyst 👋
          </h1>
          <p className="text-sm text-slate-600">
            Here&apos;s your city service request intelligence overview.
          </p>
          {report && (
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-medium text-[#101B35] truncate max-w-[260px]">
                {report.fileName}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Processed{' '}
                {lastProcessedTs ? formatSnapshotDateTime(lastProcessedTs) : 'Just now'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Active ({report.distinctDays.length} sampled date{report.distinctDays.length === 1 ? '' : 's'})
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {notifications.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-xl transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-amber-600" />
                <span>{notifications.length} Notice{notifications.length === 1 ? '' : 's'}</span>
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_12px_32px_rgba(16,27,53,0.14)] p-4 space-y-2.5 z-30">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-semibold text-[#101B35]">
                      Dataset Warnings
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Close notices"
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ul className="space-y-2 max-h-48 overflow-y-auto text-xs text-amber-950">
                    {notifications.map((n, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                        <span>{n}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      setActivePage('validation');
                    }}
                    className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold text-[#4263EB] bg-indigo-50 hover:bg-indigo-100 cursor-pointer"
                  >
                    Review Column Mapping
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setActivePage('upload')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#4263EB] hover:bg-[#3654D1] rounded-xl transition-colors cursor-pointer focus-ring shadow-[0_4px_12px_rgba(66,99,235,0.25)]"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload New Dataset</span>
          </button>
        </div>
      </section>

      <GlobalFilterBar />

      {/* 5 Dynamic KPI Cards */}
      <section
        aria-label="Dashboard KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
      >
        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_6px_18px_rgba(16,27,53,0.07)] hover:-translate-y-0.5 transition-all duration-150">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Requests</span>
            <span className="w-8 h-8 rounded-xl bg-indigo-50 text-[#4263EB] flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#101B35]">
            <AnimatedNumber value={filteredRecords.length} />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {report ? `${report.distinctDays.length} sampled dates` : 'Sampled records'}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_6px_18px_rgba(16,27,53,0.07)] hover:-translate-y-0.5 transition-all duration-150">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Open Requests</span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-amber-700">
            <AnimatedNumber value={openCount} />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {openKnownPct !== null ? `${openKnownPct.toFixed(1)}% of known` : 'N/A'}
            {unknownCount > 0 ? ` · ${unknownCount.toLocaleString()} unknown` : ''}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_6px_18px_rgba(16,27,53,0.07)] hover:-translate-y-0.5 transition-all duration-150">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Closed Requests</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-emerald-700">
            <AnimatedNumber value={closedCount} />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {closedKnownPct !== null ? `${closedKnownPct.toFixed(1)}% of known` : 'N/A'}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_6px_18px_rgba(16,27,53,0.07)] hover:-translate-y-0.5 transition-all duration-150">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Boroughs Covered</span>
            <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#14B8A6] flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#101B35]">
            {report?.featureAvailability.boroughComparison ? (
              <AnimatedNumber value={namedBoroughCount} />
            ) : (
              'N/A'
            )}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {!report?.featureAvailability.boroughComparison
              ? 'Borough column unmapped'
              : filteredMissingBoroughCount > 0
              ? `${filteredMissingBoroughCount.toLocaleString()} missing/unspec.`
              : 'All named'}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_6px_18px_rgba(16,27,53,0.07)] hover:-translate-y-0.5 transition-all duration-150">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Oldest Open Request</span>
            <span className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#101B35]">
            {oldest ? <AnimatedNumber value={oldest.ageDays} decimals={1} suffix="d" /> : 'N/A'}
          </div>
          {oldest ? (
            <button
              type="button"
              onClick={() =>
                inspectRecordsWithFilter(
                  { statusGroup: 'open', borough: oldest.record.borough },
                  oldest.record.uniqueId
                )
              }
              className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold text-[#4263EB] hover:underline cursor-pointer"
            >
              <span>Trace #{oldest.record.uniqueId}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          ) : (
            <div className="mt-1.5 text-[11px] text-slate-500">No calculable open case</div>
          )}
        </div>
      </section>

      {/* Row 1 Charts: A. Borough Request Distribution (Horizontal) + B. Open vs Closed Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#101B35]">
                A. Borough Request Distribution
              </h2>
              <p className="text-xs text-slate-500">
                Sampled volume across boroughs (click any bar to trace records)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('boroughs')}
              className="text-xs font-semibold text-[#4263EB] hover:underline cursor-pointer shrink-0"
            >
              Fair Comparison →
            </button>
          </div>
          <div className="h-72">
            {boroughHorizontalData.length === 0 ? (
              <ChartEmptyState message="No borough data matches active filters." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={boroughHorizontalData}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 8, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 11, fill: '#101B35', fontWeight: 500 }}
                  />
                  <Tooltip
                    formatter={(val, _name, item) => [
                      `${Number(val).toLocaleString()} (${item?.payload?.sharePct ?? 0}%)`,
                      'Total Requests',
                    ]}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7EAF2',
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="Total"
                    name="Total Requests"
                    fill="#4263EB"
                    radius={[0, 6, 6, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { rawBorough?: string } })?.payload;
                      if (payload?.rawBorough) {
                        inspectRecordsWithFilter({ borough: payload.rawBorough });
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#101B35]">
                B. Open vs. Closed Requests
              </h2>
              <p className="text-xs text-slate-500">
                Status breakdown (Unknown tracked separately)
              </p>
            </div>
          </div>
          <div className="h-72 relative">
            {statusDonutData.length === 0 ? (
              <ChartEmptyState message="No status data in active selection." />
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDonutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="47%"
                      innerRadius={64}
                      outerRadius={94}
                      paddingAngle={3}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const payload = (entry as { statusGroup?: string })?.statusGroup;
                        if (payload) {
                          inspectRecordsWithFilter({ statusGroup: payload });
                        }
                      }}
                    >
                      {statusDonutData.map((s) => (
                        <Cell key={s.name} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => [Number(val).toLocaleString(), 'Requests']}
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #E7EAF2',
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
                  <span className="text-[11px] font-medium text-slate-500">Total</span>
                  <span className="font-display text-xl font-bold tabular-nums text-[#101B35]">
                    {filteredRecords.length.toLocaleString()}
                  </span>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Row 2 Charts: C. Complaint Category Analysis + D. Borough Comparison (Open vs Total) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#101B35]">
                C. Complaint Category Analysis
              </h2>
              <p className="text-xs text-slate-500">
                Top broad categories color-coded by service domain
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('classification')}
              className="text-xs font-semibold text-[#4263EB] hover:underline cursor-pointer shrink-0"
            >
              All Categories →
            </button>
          </div>
          <div className="h-72">
            {categoryChartData.length === 0 ? (
              <ChartEmptyState message="No categorized records match active filters." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={145}
                    tick={{ fontSize: 11, fill: '#101B35' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7EAF2',
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="Total"
                    name="Requests"
                    radius={[0, 6, 6, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { category?: string } })?.payload;
                      if (payload?.category) {
                        inspectRecordsWithFilter({ category: payload.category });
                      }
                    }}
                  >
                    {categoryChartData.map((c) => (
                      <Cell key={c.category} fill={c.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="lg:col-span-6 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#101B35]">
                D. Borough Comparison (Total vs. Open)
              </h2>
              <p className="text-xs text-slate-500">
                Grouped comparison of total volume against unresolved open requests
              </p>
            </div>
          </div>
          <div className="h-72">
            {boroughHorizontalData.length === 0 ? (
              <ChartEmptyState message="No borough comparison data in active view." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={boroughHorizontalData}
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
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
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="Total"
                    name="Total Requests"
                    fill="#4263EB"
                    radius={[5, 5, 0, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { rawBorough?: string } })?.payload;
                      if (payload?.rawBorough) {
                        inspectRecordsWithFilter({ borough: payload.rawBorough });
                      }
                    }}
                  />
                  <Bar
                    dataKey="Open"
                    name="Open Requests"
                    fill="#F59E0B"
                    radius={[5, 5, 0, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { rawBorough?: string } })?.payload;
                      if (payload?.rawBorough) {
                        inspectRecordsWithFilter({
                          borough: payload.rawBorough,
                          statusGroup: 'open',
                        });
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Row 3: E. Request Aging Analysis / Sampled Dates Volume + Priority Review Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#101B35]">
                {agingOrDatesTab === 'aging'
                  ? 'E. Request Aging Analysis'
                  : 'E. Sampled Dates Volume'}
              </h2>
              <p className="text-xs text-slate-500">
                {agingOrDatesTab === 'aging'
                  ? `Open requests distributed by age bucket (${agedRecords.length.toLocaleString()} open)`
                  : `Daily status composition across ${dailyData.length} sampled date(s)`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex p-0.5 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
                <button
                  type="button"
                  onClick={() => setAgingOrDatesTab('aging')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    agingOrDatesTab === 'aging'
                      ? 'bg-white text-[#101B35] shadow-xs'
                      : 'text-slate-500 hover:text-[#101B35]'
                  }`}
                >
                  Aging Buckets
                </button>
                <button
                  type="button"
                  onClick={() => setAgingOrDatesTab('dates')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    agingOrDatesTab === 'dates'
                      ? 'bg-white text-[#101B35] shadow-xs'
                      : 'text-slate-500 hover:text-[#101B35]'
                  }`}
                >
                  Sampled Dates
                </button>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('aging')}
                className="text-xs font-semibold text-[#4263EB] hover:underline cursor-pointer shrink-0"
              >
                Aging View →
              </button>
            </div>
          </div>

          <div className="h-64">
            {agingOrDatesTab === 'aging' ? (
              agedRecords.length === 0 ? (
                <ChartEmptyState message="No open requests with valid Created Date in current selection." />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={agingBucketData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #E7EAF2',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Open Requests"
                      radius={[6, 6, 0, 0]}
                      className="cursor-pointer"
                      onClick={() => setActivePage('aging')}
                    >
                      {agingBucketData.map((b) => (
                        <Cell key={b.bucket} fill={b.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : dailyData.length === 0 ? (
              <ChartEmptyState message="No timestamped records in active selection." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7EAF2',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="closed"
                    name="Closed"
                    stackId="d"
                    fill="#10B981"
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { dayKey?: string } })?.payload;
                      if (payload?.dayKey) {
                        inspectRecordsWithFilter({
                          dateFrom: payload.dayKey,
                          dateTo: payload.dayKey,
                          statusGroup: 'closed',
                        });
                      }
                    }}
                  />
                  <Bar
                    dataKey="open"
                    name="Open"
                    stackId="d"
                    fill="#F59E0B"
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { dayKey?: string } })?.payload;
                      if (payload?.dayKey) {
                        inspectRecordsWithFilter({
                          dateFrom: payload.dayKey,
                          dateTo: payload.dayKey,
                          statusGroup: 'open',
                        });
                      }
                    }}
                  />
                  <Bar
                    dataKey="unknown"
                    name="Unknown"
                    stackId="d"
                    fill="#64748B"
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { dayKey?: string } })?.payload;
                      if (payload?.dayKey) {
                        inspectRecordsWithFilter({
                          dateFrom: payload.dayKey,
                          dateTo: payload.dayKey,
                          statusGroup: 'unknown',
                        });
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#101B35]">
                Priority Review Highlights
              </h2>
              <p className="text-xs text-slate-500">
                Deterministic human-review suggestions
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('priority')}
              className="text-xs font-semibold text-[#4263EB] hover:underline cursor-pointer shrink-0"
            >
              View All Rules →
            </button>
          </div>

          {recommendations.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No priority review rules triggered in the current filtered view.
            </div>
          ) : (
            <div className="divide-y divide-[#E7EAF2]">
              {recommendations.slice(0, 3).map((rec) => (
                <div key={rec.id} className="py-3 first:pt-1 last:pb-0 space-y-1">
                  <div className="text-[11px] font-mono font-medium text-[#14B8A6]">
                    {rec.ruleLabel}
                  </div>
                  <div className="text-xs font-semibold text-[#101B35]">{rec.title}</div>
                  <p className="text-xs text-slate-600 line-clamp-2">{rec.explanation}</p>
                  <button
                    type="button"
                    onClick={() => inspectRecordsWithFilter(rec.filterPatch)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4263EB] hover:underline cursor-pointer pt-0.5"
                  >
                    <span>Inspect {rec.supportingCount.toLocaleString()} supporting records</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* NYC Geographic Heatmap (OpenStreetMap) */}
      <BoroughMapHeatmap />
    </div>
  );
}
