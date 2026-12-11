import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { formatBoroughLabel } from '../../lib/analytics';
import type { ServiceRecord } from '../../types/dataset';
import { GlobalFilterBar } from '../GlobalFilterBar';
import { CategoryBadge, StatusBadge } from '../ui/CivicUI';

type SortField = 'createdTs' | 'ageDays' | 'borough' | 'category' | 'statusRaw';

export function EvidencePage() {
  const {
    filteredRecords,
    analysisRefTs,
    selectedRecordId,
    setSelectedRecordId,
    exportFilteredCsv,
    clearFilters,
    hasActiveFilters,
  } = useReview();

  const [sortField, setSortField] = useState<SortField>('createdTs');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const computeAgeDays = (r: ServiceRecord): number | null => {
    if (
      r.statusGroup !== 'open' ||
      r.createdTs === null ||
      analysisRefTs === null ||
      r.createdTs > analysisRefTs
    ) {
      return null;
    }
    return (analysisRefTs - r.createdTs) / 86_400_000;
  };

  const sortedRecords = useMemo(() => {
    const copy = [...filteredRecords];
    copy.sort((a, b) => {
      if (sortField === 'createdTs') {
        const av = a.createdTs ?? -1;
        const bv = b.createdTs ?? -1;
        return sortAsc ? av - bv : bv - av;
      }
      if (sortField === 'ageDays') {
        const aa = computeAgeDays(a) ?? -1;
        const ba = computeAgeDays(b) ?? -1;
        return sortAsc ? aa - ba : ba - aa;
      }
      const sa = String(a[sortField] || '');
      const sb = String(b[sortField] || '');
      return sortAsc ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
    return copy;
  }, [filteredRecords, sortField, sortAsc, analysisRefTs]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    if (selectedRecordId) {
      const idx = sortedRecords.findIndex((r) => r.uniqueId === selectedRecordId);
      if (idx !== -1) {
        setPage(Math.floor(idx / pageSize));
        return;
      }
    }
    setPage(0);
  }, [filteredRecords, selectedRecordId, sortedRecords]);

  const pageRows = useMemo(
    () => sortedRecords.slice(safePage * pageSize, (safePage + 1) * pageSize),
    [sortedRecords, safePage]
  );

  const selectedRecord = useMemo(
    () => sortedRecords.find((r) => r.uniqueId === selectedRecordId) || null,
    [sortedRecords, selectedRecordId]
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortAsc((v) => !v);
    else {
      setSortField(field);
      setSortAsc(field !== 'createdTs' && field !== 'ageDays');
    }
  };

  const SortIndicator = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortAsc ? <ArrowUp className="w-3 h-3 inline ml-1" /> : <ArrowDown className="w-3 h-3 inline ml-1" />;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
            Evidence Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Trace every dashboard statistic back to raw citizen service-request records and inspect all source columns.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredRecords.length === 0}
          onClick={() => exportFilteredCsv('311_evidence_filtered')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#14B8A6] hover:bg-teal-600 rounded-xl cursor-pointer transition-colors shadow-[0_2px_8px_rgba(20,184,166,0.28)] disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV ({filteredRecords.length.toLocaleString()})</span>
        </button>
      </div>

      <GlobalFilterBar showSearch />

      {/* Quick Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 font-medium">Sort order:</span>
          {[
            { field: 'createdTs' as SortField, label: 'Creation Date' },
            { field: 'ageDays' as SortField, label: 'Open Age' },
            { field: 'borough' as SortField, label: 'Borough' },
            { field: 'category' as SortField, label: 'Category' },
          ].map((btn) => (
            <button
              key={btn.field}
              type="button"
              onClick={() => toggleSort(btn.field)}
              className={`px-3 py-1.5 rounded-xl border font-medium inline-flex items-center transition-colors cursor-pointer ${
                sortField === btn.field
                  ? 'bg-[#101B35] text-white border-[#101B35]'
                  : 'bg-white text-slate-700 border-[#E7EAF2] hover:bg-slate-50'
              }`}
            >
              <span>{btn.label}</span>
              <SortIndicator field={btn.field} />
            </button>
          ))}
        </div>
        <span className="text-slate-500">Click any row to open the full record drawer</span>
      </div>

      <section className="rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] overflow-hidden">
        {pageRows.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Search className="w-7 h-7 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-[#101B35]">No matching records found</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Adjust your search keyword, borough, category, or date range filters to view underlying records.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 text-xs font-semibold text-[#4263EB] bg-indigo-50 hover:bg-indigo-100 rounded-xl cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#F5F7FC] border-b border-[#E7EAF2] text-slate-600">
                <tr>
                  <th className="py-3 pl-5 pr-3 font-semibold">Complaint ID</th>
                  <th
                    onClick={() => toggleSort('createdTs')}
                    className="py-3 px-3 font-semibold cursor-pointer hover:text-[#101B35] whitespace-nowrap"
                  >
                    Created Date <SortIndicator field="createdTs" />
                  </th>
                  <th
                    onClick={() => toggleSort('borough')}
                    className="py-3 px-3 font-semibold cursor-pointer hover:text-[#101B35] whitespace-nowrap"
                  >
                    Borough <SortIndicator field="borough" />
                  </th>
                  <th className="py-3 px-3 font-semibold">Complaint Type</th>
                  <th
                    onClick={() => toggleSort('category')}
                    className="py-3 px-3 font-semibold cursor-pointer hover:text-[#101B35] whitespace-nowrap"
                  >
                    Broad Category <SortIndicator field="category" />
                  </th>
                  <th
                    onClick={() => toggleSort('statusRaw')}
                    className="py-3 px-3 font-semibold cursor-pointer hover:text-[#101B35] whitespace-nowrap"
                  >
                    Status <SortIndicator field="statusRaw" />
                  </th>
                  <th
                    onClick={() => toggleSort('ageDays')}
                    className="py-3 pl-3 pr-5 font-semibold text-right cursor-pointer hover:text-[#101B35] whitespace-nowrap"
                  >
                    Open Age <SortIndicator field="ageDays" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF2]">
                {pageRows.map((r) => {
                  const age = computeAgeDays(r);
                  const active = selectedRecord?.uniqueId === r.uniqueId;
                  return (
                    <tr
                      key={`${r.uniqueId}-${r.rowIndex}`}
                      onClick={() => setSelectedRecordId(active ? null : r.uniqueId)}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-indigo-50/70' : 'hover:bg-[#F5F7FC]'
                      }`}
                    >
                      <td className="py-2.5 pl-5 pr-3 font-mono font-semibold text-[#4263EB] whitespace-nowrap">
                        #{r.uniqueId}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {r.createdDateRaw || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-[#101B35] font-medium whitespace-nowrap">
                        {formatBoroughLabel(r.borough)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 max-w-[180px] truncate">
                        {r.complaintTypeRaw || '—'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <CategoryBadge category={r.category} />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge statusRaw={r.statusRaw} statusGroup={r.statusGroup} />
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums font-medium text-[#101B35] whitespace-nowrap">
                        {age !== null ? `${age.toFixed(1)}d` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-[#E7EAF2] bg-[#F5F7FC]/60 flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Page {safePage + 1} of {totalPages.toLocaleString()}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                aria-label="Previous page"
                className="p-2 rounded-xl bg-white border border-[#E7EAF2] disabled:opacity-40 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                aria-label="Next page"
                className="p-2 rounded-xl bg-white border border-[#E7EAF2] disabled:opacity-40 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Smooth Slide-over Record Details Drawer */}
      <AnimatePresence>
        {selectedRecord && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label={`Record ${selectedRecord.uniqueId} details`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedRecordId(null)}
              className="fixed inset-0 bg-[#101B35]/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-md bg-white h-full shadow-[-12px_0_32px_rgba(16,27,53,0.16)] border-l border-[#E7EAF2] flex flex-col z-10"
            >
              <div className="px-6 py-4 border-b border-[#E7EAF2] flex items-center justify-between bg-[#101B35] text-white">
                <div>
                  <div className="text-[11px] font-mono text-[#67D5E5]">
                    Source Row #{selectedRecord.rowIndex}
                  </div>
                  <h2 className="font-display text-base font-bold">
                    Record #{selectedRecord.uniqueId}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecordId(null)}
                  aria-label="Close record details"
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-5 flex-1">
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Status</span>
                    <StatusBadge
                      statusRaw={selectedRecord.statusRaw}
                      statusGroup={selectedRecord.statusGroup}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Broad Category</span>
                    <CategoryBadge category={selectedRecord.category} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Classification Rule</span>
                    <span className="text-[#101B35] font-medium text-right">
                      {selectedRecord.classificationRule}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E7EAF2] space-y-2.5">
                  <div className="text-xs font-bold text-[#101B35]">
                    Preserved Source Record Columns
                  </div>
                  <dl className="divide-y divide-[#E7EAF2] rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] px-4 text-xs">
                    {Object.entries(selectedRecord.rawRecord).map(([col, val]) => (
                      <div key={col} className="py-2.5 flex justify-between gap-4">
                        <dt className="text-slate-500 font-medium shrink-0">{col}</dt>
                        <dd className="font-mono text-[#101B35] text-right break-all">
                          {val || '(Blank)'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
