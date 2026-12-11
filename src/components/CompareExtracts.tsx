import React, { useRef, useState } from 'react';
import { ArrowLeftRight, ArrowUpRight, CheckCircle2, Clock, FilePlus2, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { RequestTable } from './RequestTable';

type DiffTab = 'new' | 'closed' | 'aged' | 'reopened';

export function CompareExtracts() {
  const {
    requests,
    meta,
    baselineRequests,
    baselineMeta,
    extractDiff,
    loadSampleBaseline,
    loadBaselineCsvText,
    loadCsvText,
    swapExtracts,
    clearBaseline,
    clearFilters,
    setFilterPatch,
    setActiveTab,
    showToast,
  } = useOperations();

  const baseFileRef = useRef<HTMLInputElement | null>(null);
  const curFileRef = useRef<HTMLInputElement | null>(null);
  const [diffTab, setDiffTab] = useState<DiffTab>('aged');

  const onBaselineFile = async (f: File) => {
    const text = await f.text();
    await loadBaselineCsvText(text, f.name);
  };

  const onCurrentFile = async (f: File) => {
    const text = await f.text();
    const ok = await loadCsvText(text, f.name);
    if (ok) showToast(`Replaced current extract with "${f.name}"`);
  };

  const activeRows = extractDiff
    ? diffTab === 'new'
      ? extractDiff.newRequests
      : diffTab === 'closed'
      ? extractDiff.closedRequests
      : diffTab === 'aged'
      ? extractDiff.agedRequests
      : extractDiff.reopenedRequests
    : [];

  const applyDiffToViz = () => {
    clearFilters();
    if (diffTab === 'aged') {
      setFilterPatch({ status: 'OPEN_ONLY' });
    } else if (diffTab === 'closed') {
      setFilterPatch({ status: 'Closed' });
    } else if (diffTab === 'reopened') {
      setFilterPatch({ status: 'OPEN_ONLY' });
    }
    setActiveTab('viz');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Compare Extracts
          </h1>
          <p className="mt-0.5 text-xs md:text-sm text-slate-500 dark:text-slate-400">
            Track Unique Key transitions between a prior baseline snapshot and the current shift export.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={baselineRequests.length === 0}
            onClick={swapExtracts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Swap</span>
          </button>
          <button
            type="button"
            disabled={baselineRequests.length === 0}
            onClick={clearBaseline}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Step 1 & Step 2 Extract Loaders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Baseline */}
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              1. Baseline Snapshot
            </span>
            {baselineMeta && (
              <span className="font-mono text-xs tabular-nums text-teal-700 dark:text-teal-400">
                {baselineRequests.length.toLocaleString()} rows
              </span>
            )}
          </div>

          <input
            ref={baseFileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onBaselineFile(f);
              e.target.value = '';
            }}
          />

          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
            {baselineMeta ? baselineMeta.fileName : 'No baseline extract loaded'}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSampleBaseline}
              className="px-3 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 rounded-md cursor-pointer"
            >
              Load Aug 29 Sample
            </button>
            <button
              type="button"
              onClick={() => baseFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-md cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Baseline CSV</span>
            </button>
          </div>
        </div>

        {/* Current */}
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              2. Current Shift Extract
            </span>
            <span className="font-mono text-xs tabular-nums text-teal-700 dark:text-teal-400">
              {requests.length.toLocaleString()} rows
            </span>
          </div>

          <input
            ref={curFileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onCurrentFile(f);
              e.target.value = '';
            }}
          />

          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
            {meta ? meta.fileName : 'Current extract'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => curFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-md cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Replace Current CSV</span>
            </button>
          </div>
        </div>
      </div>

      {!extractDiff ? (
        <div className="p-10 rounded-lg bg-white dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Load a baseline snapshot to compute New, Closed, Aged, and Reopened request transitions.
          </p>
          <button
            type="button"
            onClick={loadSampleBaseline}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 rounded-lg cursor-pointer"
          >
            Load Sample Baseline (Aug 29, 06:00)
          </button>
        </div>
      ) : (
        <>
          {/* 4 Diff Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                {
                  id: 'new' as DiffTab,
                  label: 'New Requests',
                  count: extractDiff.newRequests.length,
                  icon: FilePlus2,
                  color: 'text-sky-700 dark:text-sky-400',
                },
                {
                  id: 'closed' as DiffTab,
                  label: 'Closed Since Base',
                  count: extractDiff.closedRequests.length,
                  icon: CheckCircle2,
                  color: 'text-emerald-700 dark:text-emerald-400',
                },
                {
                  id: 'aged' as DiffTab,
                  label: 'Aged (Still Open)',
                  count: extractDiff.agedRequests.length,
                  icon: Clock,
                  color: 'text-amber-700 dark:text-amber-400',
                },
                {
                  id: 'reopened' as DiffTab,
                  label: 'Reopened',
                  count: extractDiff.reopenedRequests.length,
                  icon: RotateCcw,
                  color: 'text-red-700 dark:text-red-400',
                },
              ]
            ).map((card) => {
              const Icon = card.icon;
              const selected = diffTab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setDiffTab(card.id)}
                  className={`p-4 rounded-lg border text-left transition-colors cursor-pointer focus-ring ${
                    selected
                      ? 'bg-teal-50/50 dark:bg-teal-950/40 border-teal-600 dark:border-teal-400'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                    <span>{card.label}</span>
                    <Icon className={`w-4 h-4 ${card.color}`} />
                  </div>
                  <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {card.count.toLocaleString()}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Diff matches records by <span className="font-mono">Unique Key</span>. Records purged or truncated before export are excluded.
            </p>
            <button
              type="button"
              onClick={applyDiffToViz}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              <span>Apply as Filter in Visualizations</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <RequestTable
            rows={activeRows}
            title={`${diffTab.charAt(0).toUpperCase() + diffTab.slice(1)} Requests`}
            maxHeightClass="max-h-[460px]"
          />
        </>
      )}
    </div>
  );
}
