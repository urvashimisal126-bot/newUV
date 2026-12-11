import React from 'react';
import { Search, X } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { formatShortDay } from '../lib/dates';
import { formatBoroughName } from '../lib/stats';

export function FilterBar() {
  const {
    filters,
    setFilterPatch,
    clearFilters,
    hasActiveFilters,
    filterOptions,
    filteredRequests,
    requests,
    searchInputRef,
  } = useOperations();

  const activeBadges: { key: string; label: string; clear: () => void }[] = [];
  if (filters.borough !== 'ALL') {
    activeBadges.push({
      key: 'borough',
      label: `Borough: ${formatBoroughName(filters.borough)}`,
      clear: () => setFilterPatch({ borough: 'ALL' }),
    });
  }
  if (filters.problem !== 'ALL') {
    activeBadges.push({
      key: 'problem',
      label: `Problem: ${filters.problem}`,
      clear: () => setFilterPatch({ problem: 'ALL' }),
    });
  }
  if (filters.agency !== 'ALL') {
    activeBadges.push({
      key: 'agency',
      label: `Agency: ${filters.agency}`,
      clear: () => setFilterPatch({ agency: 'ALL' }),
    });
  }
  if (filters.status !== 'ALL') {
    const map: Record<string, string> = {
      OPEN_ONLY: 'Open & In Progress',
      OVERDUE_48: 'Overdue >48h',
    };
    activeBadges.push({
      key: 'status',
      label: `Status: ${map[filters.status] || filters.status}`,
      clear: () => setFilterPatch({ status: 'ALL' }),
    });
  }
  if (filters.ageBucket !== 'ALL') {
    activeBadges.push({
      key: 'ageBucket',
      label: `Open Age: ${filters.ageBucket}`,
      clear: () => setFilterPatch({ ageBucket: 'ALL' }),
    });
  }
  if (filters.day !== 'ALL') {
    activeBadges.push({
      key: 'day',
      label: `Day: ${formatShortDay(filters.day)}`,
      clear: () => setFilterPatch({ day: 'ALL' }),
    });
  }
  if (filters.search.trim()) {
    activeBadges.push({
      key: 'search',
      label: `Search: "${filters.search.trim()}"`,
      clear: () => setFilterPatch({ search: '' }),
    });
  }

  return (
    <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {/* Borough */}
        <select
          aria-label="Filter by Borough"
          value={filters.borough}
          onChange={(e) => setFilterPatch({ borough: e.target.value })}
          className="h-9 px-2.5 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-ring cursor-pointer"
        >
          <option value="ALL">All Boroughs</option>
          {filterOptions.boroughs.map((b) => (
            <option key={b} value={b}>
              {formatBoroughName(b)}
            </option>
          ))}
        </select>

        {/* Problem */}
        <select
          aria-label="Filter by Problem"
          value={filters.problem}
          onChange={(e) => setFilterPatch({ problem: e.target.value })}
          className="h-9 max-w-[200px] px-2.5 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-ring cursor-pointer"
        >
          <option value="ALL">All Problems</option>
          {filterOptions.problems.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {/* Agency */}
        <select
          aria-label="Filter by Agency"
          value={filters.agency}
          onChange={(e) => setFilterPatch({ agency: e.target.value })}
          className="h-9 px-2.5 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-ring cursor-pointer"
        >
          <option value="ALL">All Agencies</option>
          {filterOptions.agencies.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        {/* Status */}
        <select
          aria-label="Filter by Status"
          value={filters.status}
          onChange={(e) => setFilterPatch({ status: e.target.value })}
          className="h-9 px-2.5 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-ring cursor-pointer"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN_ONLY">Open &amp; In Progress</option>
          <option value="OVERDUE_48">Overdue &gt;48h</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Closed">Closed</option>
        </select>

        {/* Age Bucket */}
        <select
          aria-label="Filter by Open Age"
          value={filters.ageBucket}
          onChange={(e) => setFilterPatch({ ageBucket: e.target.value })}
          className="h-9 px-2.5 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-ring cursor-pointer"
        >
          <option value="ALL">Any Age</option>
          <option value=">24h">Open &gt;24h</option>
          <option value=">48h">Open &gt;48h</option>
          <option value=">72h">Open &gt;72h</option>
        </select>

        {/* Day */}
        {filterOptions.days.length > 1 && (
          <select
            aria-label="Filter by Day"
            value={filters.day}
            onChange={(e) => setFilterPatch({ day: e.target.value })}
            className="h-9 px-2.5 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-ring cursor-pointer"
          >
            <option value="ALL">All Days</option>
            {filterOptions.days.map((d) => (
              <option key={d} value={d}>
                {formatShortDay(d)}
              </option>
            ))}
          </select>
        )}

        {/* Search input */}
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={filters.search}
            onChange={(e) => setFilterPatch({ search: e.target.value })}
            placeholder="Search ID, street, problem..."
            aria-label="Search requests by ID, street, or keyword"
            className="w-full h-9 pl-8 pr-3 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-ring"
          />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Active filter removable buttons + ARIA live match count */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {activeBadges.map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={b.clear}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
            >
              <span>{b.label}</span>
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div aria-live="polite" className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Showing {filteredRequests.length.toLocaleString()} of {requests.length.toLocaleString()} requests
        </div>
      </div>
    </div>
  );
}
