import React, { useMemo } from 'react';
import { useOperations } from '../../context/OperationsContext';
import { formatBoroughName } from '../../lib/stats';
import type { BoroughNormMode } from '../../types/requests';

export function BoroughChart() {
  const {
    boroughStats,
    baselineBoroughStats,
    baselineRequests,
    loadSampleBaseline,
    normMode,
    setNormMode,
    compareOnBoroughChart,
    setCompareOnBoroughChart,
    filters,
    setFilterPatch,
  } = useOperations();

  const sorted = useMemo(() => {
    const getVal = (b: typeof boroughStats[number]) => {
      if (normMode === 'per100k') return b.per100k;
      if (normMode === 'perSqMi') return b.perSqMi;
      return b.total;
    };
    return [...boroughStats].sort((a, b) => getVal(b) - getVal(a));
  }, [boroughStats, normMode]);

  const baseMap = useMemo(() => {
    const m = new Map<string, typeof baselineBoroughStats[number]>();
    for (const b of baselineBoroughStats) m.set(b.borough, b);
    return m;
  }, [baselineBoroughStats]);

  const getMetric = (b: typeof boroughStats[number]) => {
    if (normMode === 'per100k') return b.per100k;
    if (normMode === 'perSqMi') return b.perSqMi;
    return b.total;
  };

  const maxVal = useMemo(() => {
    let max = 1;
    for (const b of sorted) {
      max = Math.max(max, getMetric(b));
      if (compareOnBoroughChart) {
        const base = baseMap.get(b.borough);
        if (base) max = Math.max(max, getMetric(base));
      }
    }
    return max;
  }, [sorted, compareOnBoroughChart, baseMap, normMode]);

  const handleToggleCompare = async () => {
    if (!compareOnBoroughChart && baselineRequests.length === 0) {
      await loadSampleBaseline();
    }
    setCompareOnBoroughChart(!compareOnBoroughChart);
  };

  const formatMetric = (v: number) =>
    normMode === 'absolute' ? Math.round(v).toLocaleString() : v.toFixed(1);

  const unitLabel =
    normMode === 'per100k'
      ? 'requests / 100k residents (2020 Census)'
      : normMode === 'perSqMi'
      ? 'requests / sq mi land area'
      : 'total requests in current view';

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          {(
            [
              { id: 'absolute', label: 'Absolute' },
              { id: 'per100k', label: 'Per 100k' },
              { id: 'perSqMi', label: 'Per sq mi' },
            ] as { id: BoroughNormMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setNormMode(m.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                normMode === m.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleToggleCompare}
          aria-pressed={compareOnBoroughChart}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer ${
            compareOnBoroughChart
              ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          {compareOnBoroughChart ? 'Comparing vs Baseline' : 'Compare vs Baseline'}
        </button>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Sorted by {unitLabel}. Click any borough bar to filter the table.
      </p>

      {/* SVG Horizontal Bar Chart */}
      <div className="space-y-3 pt-1">
        {sorted.map((b) => {
          const val = getMetric(b);
          const pct = Math.max(2, (val / maxVal) * 100);
          const isSelected = filters.borough === b.borough;
          const base = compareOnBoroughChart ? baseMap.get(b.borough) : undefined;
          const baseVal = base ? getMetric(base) : 0;
          const basePct = base ? Math.max(2, (baseVal / maxVal) * 100) : 0;

          return (
            <button
              key={b.borough}
              type="button"
              onClick={() =>
                setFilterPatch({ borough: isSelected ? 'ALL' : b.borough })
              }
              className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer focus-ring ${
                isSelected
                  ? 'border-teal-600 dark:border-teal-400 bg-teal-50/40 dark:bg-teal-950/30'
                  : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-700/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {formatBoroughName(b.borough)}
                </span>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    {b.overdue48Count} &gt;48h
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatMetric(val)}
                  </span>
                </div>
              </div>

              {/* Current bar */}
              <div className="w-full h-5 rounded bg-slate-100 dark:bg-slate-900 overflow-hidden">
                <div
                  className="h-full rounded transition-all duration-150 bg-teal-600 dark:bg-teal-400"
                  style={{ width: `${pct}%` }}
                />
              </div>

              {/* Baseline grouped bar */}
              {compareOnBoroughChart && base && (
                <div className="mt-1 flex items-center gap-2">
                  <div className="flex-1 h-2.5 rounded bg-slate-100 dark:bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded bg-slate-400 dark:bg-slate-500"
                      style={{ width: `${basePct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    base {formatMetric(baseVal)}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {normMode !== 'absolute' && (
        <p className="pt-2 border-t border-slate-100 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
          Note: Per-capita normalization uses 2020 Census resident population; Manhattan daytime worker &amp; visitor density is higher than resident count alone.
        </p>
      )}
    </div>
  );
}
