import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Info, MapPin, Scale } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { formatBoroughLabel, generateBoroughComparisonNarrative } from '../../lib/analytics';
import { GlobalFilterBar } from '../GlobalFilterBar';

export function BoroughComparisonPage() {
  const {
    report,
    filteredRecords,
    boroughRows,
    categoryRows,
    inspectRecordsWithFilter,
    setActivePage,
    voiceLanguage,
  } = useReview();
  const isHi = voiceLanguage === 'hinglish';

  const narrative = useMemo(
    () => generateBoroughComparisonNarrative(boroughRows, filteredRecords.length, voiceLanguage),
    [boroughRows, filteredRecords.length, voiceLanguage]
  );

  if (report && !report.featureAvailability.boroughComparison) {
    return (
      <div className="p-8 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
        <h2 className="font-display text-base font-bold text-[#101B35]">
          Fair Borough Comparison Disabled
        </h2>
        <p className="text-sm text-slate-600">
          No Borough column is currently mapped. Map a Borough column in Column Mapping &amp; Validation to enable borough comparisons.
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

  const chartData = boroughRows.map((b) => ({
    rawBorough: b.borough,
    name: formatBoroughLabel(b.borough),
    totalRequests: b.totalRequests,
    sharePct: Number(b.sharePct.toFixed(1)),
    openCount: b.openCount,
    closedCount: b.closedCount,
    unknownCount: b.unknownCount,
    openPct: b.openPct !== null ? Number(b.openPct.toFixed(1)) : 0,
  }));

  const topCategories = categoryRows.slice(0, 6).map((c) => c.category);
  const namedBoroughs = boroughRows.filter((b) => b.borough !== 'Missing / Unspecified');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
          {isHi ? 'Borough Tulna (Fair Comparison)' : 'Fair Borough Comparison'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isHi
            ? 'Sirf total count ke bajaye sample share, open percentage, aur sabse purani pending request ke saath boroughs ki sahi tulna karein.'
            : 'Evaluate borough workloads fairly by pairing raw volume with sample share, open-request percentage, and oldest unresolved age.'}
        </p>
      </div>

      <GlobalFilterBar />

      {/* Why Fair Comparison Matters + Automated Narrative */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 p-6 rounded-2xl bg-[#101B35] text-white shadow-[0_4px_16px_rgba(16,27,53,0.12)] space-y-3">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#67D5E5] shrink-0" />
            <h2 className="font-display text-sm font-bold text-white">
              {isHi ? 'Sahi Tulna Kyun Zaroori Hai' : 'Why Fair Comparison Matters'}
            </h2>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            {isHi
              ? 'Zyada complaints aane ka matlab hamesha zyada gambhir samasya nahi hota. Bade boroughs mein naturally zyada 311 requests aati hain, jabki kam total requests wale kisi doosre borough mein unresolved ya purane pending tickets ka percentage kaafi zyada ho sakta hai.'
              : 'Higher complaint volume does not automatically mean higher urgency or more actual problems. Larger boroughs naturally generate more 311 requests, while another borough with fewer total reports can carry a much higher proportion of unresolved cases or older stalled tickets.'}
          </p>
          <p className="text-[11px] text-[#67D5E5] leading-relaxed pt-1 border-t border-white/10">
            {isHi ? (
              <>
                Yeh view raw counts ko percentage indicators (<span className="font-mono">Share %</span> aur{' '}
                <span className="font-mono">Open % of Known Status</span>) ke saath dikhata hai—bina kisi unverified population estimate ke.
              </>
            ) : (
              <>
                This view pairs raw counts with percentage indicators (<span className="font-mono">Share %</span> and{' '}
                <span className="font-mono">Open % of Known Status</span>) within the current sample—without assuming unverified population denominators.
              </>
            )}
          </p>
        </section>

        <section className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#101B35]">
              <Scale className="w-4 h-4 text-[#14B8A6] shrink-0" />
              <h2 className="font-display text-sm font-bold">
                {isHi ? 'Sample ke Hisab se Tulna Summary' : 'Sample-Scoped Comparison Summary'}
              </h2>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{narrative}</p>
          </div>
          <div className="pt-3 border-t border-[#E7EAF2] flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
            <span>
              {isHi ? 'Share % = Borough / Kul Valid × 100' : 'Share % = Borough / Total Valid × 100'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Open % = Open / (Open + Closed) × 100</span>
          </div>
        </section>
      </div>

      {/* Attractive Borough Comparison Cards */}
      <section aria-label="Borough summary cards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {boroughRows.map((b) => (
          <div
            key={b.borough}
            onClick={() => inspectRecordsWithFilter({ borough: b.borough })}
            className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] hover:shadow-[0_8px_20px_rgba(16,27,53,0.08)] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer space-y-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-[#4263EB] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-[#101B35] truncate">
                    {formatBoroughLabel(b.borough)}
                  </h3>
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {b.sharePct.toFixed(1)}% of sample
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-lg font-bold tabular-nums text-[#101B35]">
                  {b.totalRequests.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400">Total Requests</div>
              </div>
            </div>

            {/* Share Progress Indicator */}
            <div className="space-y-1">
              <div className="w-full h-1.5 rounded-full bg-[#F5F7FC] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4263EB]"
                  style={{ width: `${Math.min(100, Math.max(2, b.sharePct))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <div className="p-2 rounded-xl bg-amber-50/70 border border-amber-200/70">
                <div className="text-[10px] text-amber-800">Open Rate</div>
                <div className="font-mono font-bold tabular-nums text-amber-900">
                  {b.openPct !== null ? `${b.openPct.toFixed(1)}%` : 'N/A'}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
                <div className="text-[10px] text-slate-500">Open</div>
                <div className="font-mono font-semibold tabular-nums text-[#101B35]">
                  {b.openCount.toLocaleString()}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                <div className="text-[10px] text-emerald-800">Closed</div>
                <div className="font-mono font-semibold tabular-nums text-emerald-900">
                  {b.closedCount.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E7EAF2] flex items-center justify-between text-[11px]">
              <span className="text-slate-500">
                Unknown: <span className="font-mono text-slate-700">{b.unknownCount.toLocaleString()}</span>
              </span>
              {b.oldestOpenId && b.oldestOpenAgeDays !== null ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    inspectRecordsWithFilter(
                      { borough: b.borough, statusGroup: 'open' },
                      b.oldestOpenId!
                    );
                  }}
                  className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#4263EB] hover:underline cursor-pointer"
                >
                  <span>Oldest {b.oldestOpenAgeDays.toFixed(1)}d (#{b.oldestOpenId})</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              ) : (
                <span className="text-slate-400">No open timestamp</span>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Interactive Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2">
          <h3 className="font-display text-sm font-bold text-[#101B35]">
            Total vs. Open Requests by Borough
          </h3>
          <p className="text-xs text-slate-500">
            Click any bar to inspect the underlying borough records in Evidence Explorer
          </p>
          <div className="h-72 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #E7EAF2', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="totalRequests"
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
                  dataKey="openCount"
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
          </div>
        </section>

        <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2">
          <h3 className="font-display text-sm font-bold text-[#101B35]">
            Sample Share % vs. Open Request % (Known Statuses)
          </h3>
          <p className="text-xs text-slate-500">
            Compares each borough&apos;s share of intake against its unresolved open percentage
          </p>
          <div className="h-72 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(v, name) => [`${v}%`, name]}
                  contentStyle={{ borderRadius: 12, border: '1px solid #E7EAF2', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="sharePct"
                  name="Sample Share %"
                  fill="#5B8DEF"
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
                  dataKey="openPct"
                  name="Open % (Known)"
                  fill="#14B8A6"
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
          </div>
        </section>
      </div>

      {/* Status Composition Stacked Chart */}
      <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2">
        <h3 className="font-display text-sm font-bold text-[#101B35]">
          Status Composition by Borough (Open vs. Closed vs. Unknown)
        </h3>
        <div className="h-64 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF2" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: '1px solid #E7EAF2', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="openCount" name="Open / Pending" stackId="s" fill="#F59E0B" />
              <Bar dataKey="closedCount" name="Closed" stackId="s" fill="#10B981" />
              <Bar dataKey="unknownCount" name="Unknown Status" stackId="s" fill="#64748B" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Detailed Comparison Table */}
      <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7EAF2] flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#101B35]">
            Detailed Borough Comparison Table
          </h3>
          <span className="text-xs text-slate-500">
            Click any row or oldest request ID to inspect records
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F5F7FC] border-b border-[#E7EAF2] text-slate-600">
              <tr>
                <th className="py-3 pl-6 pr-3 font-semibold">Borough</th>
                <th className="py-3 px-3 font-semibold text-right">Total Requests</th>
                <th className="py-3 px-3 font-semibold text-right">% Share</th>
                <th className="py-3 px-3 font-semibold text-right">Open</th>
                <th className="py-3 px-3 font-semibold text-right">Closed</th>
                <th className="py-3 px-3 font-semibold text-right">Unknown</th>
                <th className="py-3 px-3 font-semibold text-right">Open % (Known)</th>
                <th className="py-3 pl-3 pr-6 font-semibold text-right">Oldest Open Request</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF2]">
              {boroughRows.map((b) => (
                <tr
                  key={b.borough}
                  onClick={() => inspectRecordsWithFilter({ borough: b.borough })}
                  className="hover:bg-[#F5F7FC] cursor-pointer transition-colors"
                >
                  <td className="py-3 pl-6 pr-3 font-semibold text-[#101B35]">
                    {formatBoroughLabel(b.borough)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#101B35]">
                    {b.totalRequests.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                    {b.sharePct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-amber-700">
                    {b.openCount.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {b.closedCount.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                    {b.unknownCount.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#14B8A6]">
                    {b.openPct !== null ? `${b.openPct.toFixed(1)}%` : 'N/A'}
                  </td>
                  <td
                    className="py-3 pl-3 pr-6 text-right font-mono tabular-nums"
                    onClick={(e) => {
                      if (b.oldestOpenId) {
                        e.stopPropagation();
                        inspectRecordsWithFilter(
                          { borough: b.borough, statusGroup: 'open' },
                          b.oldestOpenId
                        );
                      }
                    }}
                  >
                    {b.oldestOpenAgeDays !== null ? (
                      <span className="text-[#4263EB] hover:underline font-semibold">
                        {b.oldestOpenAgeDays.toFixed(1)}d (#{b.oldestOpenId})
                      </span>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Borough × Complaint Category Matrix */}
      {topCategories.length > 0 && namedBoroughs.length > 0 && (
        <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7EAF2] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#101B35]">
                Category-Wise Borough Comparison Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Click any cell to trace category records within that borough
              </p>
            </div>
          </div>
          <div className="overflow-x-auto p-5">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="py-2 pr-3 text-left font-semibold text-slate-500">Category</th>
                  {namedBoroughs.map((b) => (
                    <th key={b.borough} className="py-2 px-2 text-center font-semibold text-[#101B35]">
                      {formatBoroughLabel(b.borough)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF2]">
                {topCategories.map((cat) => {
                  const row = categoryRows.find((c) => c.category === cat);
                  const maxInCat = Math.max(
                    1,
                    ...namedBoroughs.map((b) => row?.byBorough[b.borough] || 0)
                  );
                  return (
                    <tr key={cat}>
                      <td className="py-2 pr-3 font-medium text-[#101B35] whitespace-nowrap">
                        {cat}
                      </td>
                      {namedBoroughs.map((b) => {
                        const cnt = row?.byBorough[b.borough] || 0;
                        const intensity = cnt / maxInCat;
                        const bg =
                          cnt === 0
                            ? 'bg-[#F5F7FC] text-slate-400'
                            : intensity > 0.7
                            ? 'bg-[#101B35] text-white'
                            : intensity > 0.4
                            ? 'bg-[#4263EB] text-white'
                            : 'bg-indigo-50 text-[#101B35]';
                        return (
                          <td key={b.borough} className="p-1">
                            <button
                              type="button"
                              disabled={cnt === 0}
                              onClick={() =>
                                inspectRecordsWithFilter({ borough: b.borough, category: cat })
                              }
                              className={`w-full py-2 px-2.5 rounded-xl font-mono tabular-nums text-center transition-transform hover:scale-[1.02] cursor-pointer disabled:cursor-default disabled:hover:scale-100 ${bg}`}
                            >
                              {cnt.toLocaleString()}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
