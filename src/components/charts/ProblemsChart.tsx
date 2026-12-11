import React, { useState } from 'react';
import { useOperations } from '../../context/OperationsContext';
import { formatBoroughName } from '../../lib/stats';

const BOROUGH_COLORS: Record<string, string> = {
  BROOKLYN: 'bg-teal-600 dark:bg-teal-400',
  QUEENS: 'bg-sky-600 dark:bg-sky-400',
  MANHATTAN: 'bg-slate-600 dark:bg-slate-400',
  BRONX: 'bg-amber-600 dark:bg-amber-400',
  'STATEN ISLAND': 'bg-emerald-600 dark:bg-emerald-400',
};

const BOROUGH_ORDER = ['BROOKLYN', 'QUEENS', 'MANHATTAN', 'BRONX', 'STATEN ISLAND'];

export function ProblemsChart() {
  const { problemsBreakdown, filters, setFilterPatch } = useOperations();
  const [stacked, setStacked] = useState(true);

  if (problemsBreakdown.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        No problem categories match the current filters.
      </div>
    );
  }

  const maxTotal = Math.max(...problemsBreakdown.map((p) => p.total), 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          {BOROUGH_ORDER.map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-sm ${BOROUGH_COLORS[b]}`} />
              {formatBoroughName(b)}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setStacked((s) => !s)}
          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          {stacked ? 'Mode: Stacked by Borough' : 'Mode: Total Count'}
        </button>
      </div>

      <div className="space-y-2">
        {problemsBreakdown.map((row) => {
          const isSelected = filters.problem === row.problem;
          const totalPct = Math.max(2, (row.total / maxTotal) * 100);

          return (
            <button
              key={row.problem}
              type="button"
              onClick={() =>
                setFilterPatch({ problem: isSelected ? 'ALL' : row.problem })
              }
              className={`w-full text-left p-2 rounded-lg border transition-colors cursor-pointer focus-ring ${
                isSelected
                  ? 'border-teal-600 dark:border-teal-400 bg-teal-50/40 dark:bg-teal-950/30'
                  : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-700/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {row.problem}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {row.total.toLocaleString()}
                </span>
              </div>

              <div className="w-full h-3.5 rounded bg-slate-100 dark:bg-slate-900 overflow-hidden flex">
                {stacked ? (
                  BOROUGH_ORDER.map((b) => {
                    const cnt = row.byBorough[b] || 0;
                    if (cnt === 0) return null;
                    const segPct = (cnt / maxTotal) * 100;
                    return (
                      <div
                        key={b}
                        title={`${formatBoroughName(b)}: ${cnt}`}
                        className={`h-full ${BOROUGH_COLORS[b]}`}
                        style={{ width: `${segPct}%` }}
                      />
                    );
                  })
                ) : (
                  <div
                    className="h-full rounded bg-teal-600 dark:bg-teal-400"
                    style={{ width: `${totalPct}%` }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
