import React from 'react';
import { useOperations } from '../../context/OperationsContext';
import { formatHours } from '../../lib/dates';
import { formatBoroughName } from '../../lib/stats';

export function AgingHeatmap() {
  const { heatmap, filters, setFilterPatch } = useOperations();

  if (heatmap.problems.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        No open requests match the current filters to compute an aging matrix.
      </div>
    );
  }

  const cellMap = new Map(heatmap.cells.map((c) => [`${c.borough}||${c.problem}`, c]));

  const getCellStyle = (medianAge: number, count: number) => {
    if (count < 3) {
      return 'bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-dashed border-slate-200 dark:border-slate-700';
    }
    if (medianAge >= 48) {
      return 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-red-200 dark:border-red-900';
    }
    if (medianAge >= 24) {
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900';
    }
    return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Median open-case age by Borough × Problem. Cells with &ge;3 open cases are color-coded; click any cell to filter.
        </p>
        <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-100 dark:bg-emerald-900 border border-emerald-300 dark:border-emerald-700" />
            &lt;24h
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-100 dark:bg-amber-900 border border-amber-300 dark:border-amber-700" />
            24–48h
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-100 dark:bg-red-900 border border-red-300 dark:border-red-700" />
            &gt;48h
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm border border-dashed border-slate-300 dark:border-slate-600" />
            n &lt; 3
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="py-2 pr-3 text-left font-medium text-slate-500 dark:text-slate-400">
                Problem (Open)
              </th>
              {heatmap.boroughs.map((b) => (
                <th
                  key={b}
                  className="py-2 px-1.5 text-center font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
                >
                  {formatBoroughName(b)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {heatmap.problems.map((prob) => (
              <tr key={prob}>
                <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200 max-w-[180px] truncate" title={prob}>
                  {prob}
                </td>
                {heatmap.boroughs.map((b) => {
                  const cell = cellMap.get(`${b}||${prob}`);
                  if (!cell) {
                    return (
                      <td key={b} className="p-1 text-center text-slate-300 dark:text-slate-700">
                        —
                      </td>
                    );
                  }
                  const active =
                    filters.borough === b && filters.problem === prob && filters.status === 'OPEN_ONLY';
                  return (
                    <td key={b} className="p-1">
                      <button
                        type="button"
                        onClick={() =>
                          setFilterPatch(
                            active
                              ? { borough: 'ALL', problem: 'ALL', status: 'ALL' }
                              : { borough: b, problem: prob, status: 'OPEN_ONLY' }
                          )
                        }
                        title={`${formatBoroughName(b)} · ${prob}: ${cell.openCount} open, median ${formatHours(cell.medianAgeHours)}, max ${formatHours(cell.maxAgeHours)}`}
                        className={`w-full py-1.5 px-1.5 rounded border text-center transition-colors cursor-pointer focus-ring ${getCellStyle(
                          cell.medianAgeHours,
                          cell.openCount
                        )} ${active ? 'ring-2 ring-teal-600 dark:ring-teal-400' : ''}`}
                      >
                        <div className="font-mono font-semibold tabular-nums">
                          {formatHours(cell.medianAgeHours)}
                        </div>
                        <div className="font-mono text-[10px] opacity-80 tabular-nums">
                          {cell.openCount} open
                        </div>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
