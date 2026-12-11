import React from 'react';
import { Filter, RotateCcw, Search, X } from 'lucide-react';
import { useReview } from '../context/ReviewContext';
import { formatBoroughLabel } from '../lib/analytics';

export function GlobalFilterBar({ showSearch = false }: { showSearch?: boolean }) {
  const {
    filters,
    setFilterPatch,
    clearFilters,
    hasActiveFilters,
    filterOptions,
    filteredRecords,
    records,
    voiceLanguage,
  } = useReview();
  const isHi = voiceLanguage === 'hinglish';

  return (
    <section
      aria-label="Global dataset filters"
      className="p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101B35] pr-1">
          <Filter className="w-3.5 h-3.5 text-[#4263EB]" />
          <span>{isHi ? 'Filter' : 'Filters'}</span>
        </div>

        <select
          aria-label="Filter by Borough"
          value={filters.borough}
          onChange={(e) => setFilterPatch({ borough: e.target.value })}
          className="h-9 px-3 text-xs rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring cursor-pointer transition-colors hover:border-slate-300"
        >
          <option value="ALL">{isHi ? 'Sabhi Boroughs' : 'All Boroughs'}</option>
          {filterOptions.boroughs.map((b) => (
            <option key={b} value={b}>
              {formatBoroughLabel(b)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Complaint Category"
          value={filters.category}
          onChange={(e) => setFilterPatch({ category: e.target.value })}
          className="h-9 max-w-[220px] px-3 text-xs rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring cursor-pointer transition-colors hover:border-slate-300"
        >
          <option value="ALL">{isHi ? 'Sabhi Categories' : 'All Categories'}</option>
          {filterOptions.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Request Status"
          value={filters.statusGroup}
          onChange={(e) => setFilterPatch({ statusGroup: e.target.value })}
          className="h-9 px-3 text-xs rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring cursor-pointer transition-colors hover:border-slate-300"
        >
          <option value="ALL">{isHi ? 'Sabhi Status' : 'All Statuses'}</option>
          <option value="open">{isHi ? 'Open / Baki' : 'Open / Pending'}</option>
          <option value="closed">{isHi ? 'Closed / Band' : 'Closed'}</option>
          <option value="unknown">{isHi ? 'Unknown Status' : 'Unknown Status'}</option>
        </select>

        <div className="inline-flex items-center gap-1.5">
          <label className="text-[11px] font-medium text-slate-500" htmlFor="filter-date-from">
            {isHi ? 'Se' : 'From'}
          </label>
          <input
            id="filter-date-from"
            type="date"
            min={filterOptions.minDay}
            max={filterOptions.maxDay}
            value={filters.dateFrom}
            onChange={(e) => setFilterPatch({ dateFrom: e.target.value })}
            className="h-9 px-2.5 text-xs font-mono rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring"
          />
          <label className="text-[11px] font-medium text-slate-500" htmlFor="filter-date-to">
            {isHi ? 'Tak' : 'To'}
          </label>
          <input
            id="filter-date-to"
            type="date"
            min={filterOptions.minDay}
            max={filterOptions.maxDay}
            value={filters.dateTo}
            onChange={(e) => setFilterPatch({ dateTo: e.target.value })}
            className="h-9 px-2.5 text-xs font-mono rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring"
          />
        </div>

        {showSearch && (
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search by Complaint ID or keyword"
              placeholder="Search ID, complaint type, agency, status..."
              value={filters.search}
              onChange={(e) => setFilterPatch({ search: e.target.value })}
              className="h-9 w-full pl-8 pr-3 text-xs rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] placeholder:text-slate-400 focus-ring"
            />
          </div>
        )}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 px-3.5 text-xs font-semibold text-[#4263EB] bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E7EAF2]/80 text-xs text-slate-500">
        <span aria-live="polite" className="font-mono tabular-nums">
          Showing {filteredRecords.length.toLocaleString()} of {records.length.toLocaleString()} valid records
        </span>
        {filters.rawComplaintType !== 'ALL' && (
          <button
            type="button"
            onClick={() => setFilterPatch({ rawComplaintType: 'ALL' })}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-medium cursor-pointer hover:bg-teal-100 transition-colors"
          >
            <span>Complaint Type: {filters.rawComplaintType}</span>
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </section>
  );
}
