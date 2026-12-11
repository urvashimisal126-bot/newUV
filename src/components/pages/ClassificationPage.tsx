import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, CheckCircle2, HelpCircle, Info, Layers, Search } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { formatBoroughLabel } from '../../lib/analytics';
import { GlobalFilterBar } from '../GlobalFilterBar';
import { CategoryBadge, getCategoryMeta } from '../ui/CivicUI';

export function ClassificationPage() {
  const {
    report,
    filteredRecords,
    categoryRows,
    boroughRows,
    mappingInspections,
    inspectRecordsWithFilter,
    setActivePage,
  } = useReview();

  const [mapQuery, setMapQuery] = useState('');

  const namedBoroughs = useMemo(
    () => boroughRows.filter((b) => b.borough !== 'Missing / Unspecified').map((b) => b.borough),
    [boroughRows]
  );

  const methodStats = useMemo(() => {
    let typeMapped = 0;
    let keywordMapped = 0;
    let unclassified = 0;
    for (const r of filteredRecords) {
      if (r.classificationMethod === 'type-mapping') typeMapped++;
      else if (r.classificationMethod === 'keyword-rule') keywordMapped++;
      else unclassified++;
    }
    const classified = filteredRecords.length - unclassified;
    return {
      total: filteredRecords.length,
      classified,
      typeMapped,
      keywordMapped,
      unclassified,
    };
  }, [filteredRecords]);

  const chartData = useMemo(
    () =>
      categoryRows.map((c) => ({
        category: c.category,
        short: c.category.length > 22 ? `${c.category.slice(0, 21)}…` : c.category,
        total: c.total,
        openCount: c.openCount,
        closedCount: c.closedCount,
        color: getCategoryMeta(c.category).chartColor,
      })),
    [categoryRows]
  );

  const boroughStackedData = useMemo(
    () =>
      categoryRows.slice(0, 8).map((c) => {
        const entry: Record<string, string | number> = {
          category: c.category,
          short: c.category.length > 18 ? `${c.category.slice(0, 17)}…` : c.category,
        };
        for (const b of namedBoroughs) {
          entry[formatBoroughLabel(b)] = c.byBorough[b] || 0;
        }
        return entry;
      }),
    [categoryRows, namedBoroughs]
  );

  const filteredMappings = useMemo(() => {
    const q = mapQuery.trim().toLowerCase();
    if (!q) return mappingInspections;
    return mappingInspections.filter(
      (m) =>
        m.originalType.toLowerCase().includes(q) ||
        m.broadCategory.toLowerCase().includes(q) ||
        m.rule.toLowerCase().includes(q)
    );
  }, [mappingInspections, mapQuery]);

  if (report && !report.featureAvailability.classification) {
    return (
      <div className="p-8 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
        <h2 className="font-display text-base font-bold text-[#101B35]">
          Complaint Classification Unavailable
        </h2>
        <p className="text-sm text-slate-600">
          Neither a Complaint Type / Problem column nor a Descriptor column is mapped. Classification cannot be inferred without text fields.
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

  const BOROUGH_PALETTE = ['#4263EB', '#14B8A6', '#5B8DEF', '#F59E0B', '#64748B'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
          Complaint Analysis &amp; Classification
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Deterministic grouping of municipal complaint types into understandable operational categories, with full original-label traceability.
        </p>
      </div>

      <GlobalFilterBar />

      {/* Classification Summary & Method Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Classified</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#101B35]">
            {methodStats.classified.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {methodStats.total > 0
              ? `${((methodStats.classified / methodStats.total) * 100).toFixed(1)}% of active selection`
              : '0%'}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Type &amp; Keyword Rules</span>
            <Layers className="w-4 h-4 text-[#4263EB]" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#4263EB]">
            {methodStats.typeMapped.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            +{methodStats.keywordMapped.toLocaleString()} via descriptor keywords
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Unclassified / Needs Review</span>
            <HelpCircle className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-orange-700">
            {methodStats.unclassified.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Preserved transparently without guessing
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#101B35] text-white shadow-[0_4px_14px_rgba(16,27,53,0.12)] space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#67D5E5]">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Classification Method</span>
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed">
            Rules match <span className="font-mono">Problem / Complaint Type</span> first, then fall back to{' '}
            <span className="font-mono">Descriptor</span> keywords. Original labels are always preserved.
          </p>
        </div>
      </div>

      {/* Clickable Color-Coded Category Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#101B35]">
            Interactive Category Cards (Click any category to inspect matching records)
          </h2>
        </div>
        {categoryRows.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white border border-[#E7EAF2] text-center text-xs text-slate-500">
            No complaints match the current filter selection.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {categoryRows.map((c) => {
              const meta = getCategoryMeta(c.category);
              const Icon = meta.icon;
              return (
                <button
                  key={c.category}
                  type="button"
                  onClick={() => inspectRecordsWithFilter({ category: c.category })}
                  className="text-left p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_8px_18px_rgba(16,27,53,0.08)] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBgClass}`}>
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      {c.sharePct.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-xs font-bold text-[#101B35] line-clamp-1">
                      {c.category}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-xl font-bold tabular-nums text-[#101B35]">
                        {c.total.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-amber-700 font-medium tabular-nums">
                        {c.openCount.toLocaleString()} open
                        {c.openPct !== null ? ` (${c.openPct.toFixed(0)}%)` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#E7EAF2] flex items-center justify-between text-[11px] text-[#4263EB] font-semibold">
                    <span>Filter records</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2">
          <h2 className="font-display text-sm font-bold text-[#101B35]">
            Category Volume (Color-Coded)
          </h2>
          <p className="text-xs text-slate-500">
            Click any bar to explore that complaint category in Evidence Explorer
          </p>
          <div className="h-80 pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="short"
                  width={150}
                  tick={{ fontSize: 11, fill: '#101B35' }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #E7EAF2', fontSize: 12 }}
                />
                <Bar
                  dataKey="total"
                  name="Total Requests"
                  radius={[0, 6, 6, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const payload = (entry as { payload?: { category?: string } })?.payload;
                    if (payload?.category) {
                      inspectRecordsWithFilter({ category: payload.category });
                    }
                  }}
                >
                  {chartData.map((c) => (
                    <Cell key={c.category} fill={c.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2">
          <h2 className="font-display text-sm font-bold text-[#101B35]">
            Category-Wise Borough Comparison
          </h2>
          <p className="text-xs text-slate-500">
            Stacked borough distribution across the top 8 complaint categories
          </p>
          <div className="h-80 pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={boroughStackedData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="short"
                  width={135}
                  tick={{ fontSize: 11, fill: '#101B35' }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #E7EAF2', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {namedBoroughs.map((b, idx) => (
                  <Bar
                    key={b}
                    dataKey={formatBoroughLabel(b)}
                    stackId="b"
                    fill={BOROUGH_PALETTE[idx % BOROUGH_PALETTE.length]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const payload = (entry as { payload?: { category?: string } })?.payload;
                      if (payload?.category) {
                        inspectRecordsWithFilter({ category: payload.category, borough: b });
                      }
                    }}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Transparent Original Type -> Broad Category Mapping Table */}
      <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#101B35]">
              Original Complaint Type Mapping Audit
            </h3>
            <p className="text-xs text-slate-500">
              Original dataset labels preserved alongside deterministic classification rules.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={mapQuery}
              onChange={(e) => setMapQuery(e.target.value)}
              placeholder="Filter mapping rules..."
              aria-label="Filter complaint type mappings"
              className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] focus-ring"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#F5F7FC] border-b border-[#E7EAF2] text-slate-600">
              <tr>
                <th className="py-3 pl-6 pr-3 font-semibold">Original Complaint Type</th>
                <th className="py-3 px-3 font-semibold">Broad Category</th>
                <th className="py-3 px-3 font-semibold">Method &amp; Rule</th>
                <th className="py-3 px-3 font-semibold">Confidence</th>
                <th className="py-3 pl-3 pr-6 font-semibold text-right">Records</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF2]">
              {filteredMappings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No mapping rules match &ldquo;{mapQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredMappings.map((m, idx) => (
                  <tr
                    key={`${m.originalType}-${idx}`}
                    onClick={() =>
                      inspectRecordsWithFilter(
                        m.originalType.startsWith('[Descriptor]') || m.originalType === '(Missing Value)'
                          ? { category: m.broadCategory }
                          : { rawComplaintType: m.originalType }
                      )
                    }
                    className="hover:bg-[#F5F7FC] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pl-6 pr-3 font-medium text-[#101B35]">{m.originalType}</td>
                    <td className="py-2.5 px-3">
                      <CategoryBadge category={m.broadCategory} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{m.rule}</td>
                    <td className="py-2.5 px-3 capitalize text-slate-700">{m.confidence}</td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums font-semibold text-[#101B35]">
                      {m.count.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
