import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Copy, MapPin } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { formatHours, formatTimestampCompact } from '../lib/dates';
import { formatBoroughName } from '../lib/stats';
import type { ServiceRequest } from '../types/requests';

type SortCol = 'uniqueKey' | 'createdTs' | 'problem' | 'borough' | 'agency' | 'status' | 'ageHours';

interface RequestTableProps {
  rows?: ServiceRequest[];
  title?: string;
  pageSize?: number;
  maxHeightClass?: string;
}

export function RequestTable({
  rows,
  title = 'Inspectable Requests',
  pageSize = 25,
  maxHeightClass = 'max-h-[540px]',
}: RequestTableProps) {
  const {
    filteredRequests,
    highlightedKey,
    density,
    showToast,
  } = useOperations();

  const sourceRows = rows ?? filteredRequests;

  const [sortCol, setSortCol] = useState<SortCol>('createdTs');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(0);
  const [selectedRow, setSelectedRow] = useState<ServiceRequest | null>(null);
  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map());

  const sortedRows = useMemo(() => {
    const copy = [...sourceRows];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortCol) {
        case 'uniqueKey':
          cmp = a.uniqueKey.localeCompare(b.uniqueKey);
          break;
        case 'createdTs':
          cmp = a.createdTs - b.createdTs;
          break;
        case 'problem':
          cmp = a.problem.localeCompare(b.problem);
          break;
        case 'borough':
          cmp = a.borough.localeCompare(b.borough);
          break;
        case 'agency':
          cmp = a.agency.localeCompare(b.agency);
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
        case 'ageHours':
          cmp = a.ageHours - b.ageHours;
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [sourceRows, sortCol, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    setPage(0);
  }, [sourceRows.length]);

  // Jump to highlightedKey if set
  useEffect(() => {
    if (!highlightedKey) return;
    const idx = sortedRows.findIndex((r) => r.uniqueKey === highlightedKey);
    if (idx !== -1) {
      const targetPage = Math.floor(idx / pageSize);
      setPage(targetPage);
      setSelectedRow(sortedRows[idx]);
      window.setTimeout(() => {
        const el = rowRefs.current.get(highlightedKey);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    }
  }, [highlightedKey, sortedRows, pageSize]);

  const pageRows = useMemo(() => {
    const start = safePage * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) {
      setSortAsc((v) => !v);
    } else {
      setSortCol(col);
      setSortAsc(col === 'problem' || col === 'borough');
    }
  };

  const handleRowClick = async (row: ServiceRequest) => {
    setSelectedRow((prev) => (prev?.uniqueKey === row.uniqueKey ? null : row));
    try {
      await navigator.clipboard.writeText(row.uniqueKey);
      showToast(`Copied Unique Key #${row.uniqueKey}`);
    } catch {
      showToast(`Selected #${row.uniqueKey}`);
    }
  };

  const rowPad = density === 'compact' ? 'py-1.5' : 'py-2.5';

  const renderSortIcon = (col: SortCol) => {
    if (sortCol !== col) return null;
    return sortAsc ? (
      <ArrowUp className="w-3 h-3 inline ml-0.5" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ml-0.5" />
    );
  };

  const renderStatus = (r: ServiceRequest) => {
    if (r.isOverdue48) {
      return (
        <span className="font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
          Overdue &gt;48h
        </span>
      );
    }
    if (r.status.toLowerCase() === 'in progress') {
      return (
        <span className="font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          In Progress
        </span>
      );
    }
    if (r.isOpen) {
      return (
        <span className="font-medium text-sky-700 dark:text-sky-400 whitespace-nowrap">
          Open
        </span>
      );
    }
    return (
      <span className="text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        Closed
      </span>
    );
  };

  return (
    <div className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {title}
          </h3>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            ({sortedRows.length.toLocaleString()})
          </span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
          Click row to inspect &amp; copy ID
        </span>
      </div>

      {sortedRows.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No service requests match the active filters.
        </div>
      ) : (
        <div className={`overflow-auto ${maxHeightClass}`}>
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="py-2 pl-3 pr-2 font-medium whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('uniqueKey')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    ID {renderSortIcon('uniqueKey')}
                  </button>
                </th>
                <th className="py-2 px-2 font-medium whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('createdTs')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    Created {renderSortIcon('createdTs')}
                  </button>
                </th>
                <th className="py-2 px-2 font-medium whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('problem')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    Problem {renderSortIcon('problem')}
                  </button>
                </th>
                <th className="py-2 px-2 font-medium whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('borough')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    Borough {renderSortIcon('borough')}
                  </button>
                </th>
                <th className="py-2 px-2 font-medium whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('agency')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    Agency {renderSortIcon('agency')}
                  </button>
                </th>
                <th className="py-2 px-2 font-medium whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('status')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    Status {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-2 pl-2 pr-3 font-medium text-right whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('ageHours')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    Age/Close {renderSortIcon('ageHours')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {pageRows.map((r) => {
                const isHighlighted = highlightedKey === r.uniqueKey || selectedRow?.uniqueKey === r.uniqueKey;
                return (
                  <tr
                    key={r.uniqueKey}
                    ref={(el) => {
                      if (el) rowRefs.current.set(r.uniqueKey, el);
                      else rowRefs.current.delete(r.uniqueKey);
                    }}
                    tabIndex={0}
                    onClick={() => void handleRowClick(r)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void handleRowClick(r);
                      }
                    }}
                    className={`cursor-pointer transition-colors focus-ring ${
                      isHighlighted
                        ? 'bg-teal-50 dark:bg-teal-950/60'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    <td className={`${rowPad} pl-3 pr-2 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap`}>
                      #{r.uniqueKey}
                    </td>
                    <td className={`${rowPad} px-2 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap`}>
                      {formatTimestampCompact(r.createdTs)}
                    </td>
                    <td className={`${rowPad} px-2 text-slate-800 dark:text-slate-200 max-w-[150px] truncate`} title={r.problem}>
                      {r.problem}
                    </td>
                    <td className={`${rowPad} px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                      {formatBoroughName(r.borough)}
                    </td>
                    <td className={`${rowPad} px-2 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                      {r.agency}
                    </td>
                    <td className={`${rowPad} px-2`}>
                      {renderStatus(r)}
                    </td>
                    <td className={`${rowPad} pl-2 pr-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-200 whitespace-nowrap`}>
                      {formatHours(r.ageHours)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Row Detail Inspector */}
      {selectedRow && (
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              #{selectedRow.uniqueKey} · {selectedRow.problem}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(selectedRow.uniqueKey);
                  showToast(`Copied #${selectedRow.uniqueKey}`);
                } catch {
                  // ignore
                }
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Copy ID
            </button>
          </div>
          <div className="text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {selectedRow.problemDetail && <span>{selectedRow.problemDetail}</span>}
            {selectedRow.incidentAddress && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {selectedRow.incidentAddress}
                  {selectedRow.crossStreet1 ? ` (near ${selectedRow.crossStreet1})` : ''}
                </span>
              </>
            )}
            {selectedRow.communityBoard && (
              <>
                <span aria-hidden="true">·</span>
                <span>CB {selectedRow.communityBoard}</span>
              </>
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Created: {selectedRow.createdDate}
            {selectedRow.closedDate ? ` · Closed: ${selectedRow.closedDate}` : ' · Unresolved in extract'}
          </div>
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span className="font-mono tabular-nums">
            Page {safePage + 1} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label="Previous page"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              aria-label="Next page"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
