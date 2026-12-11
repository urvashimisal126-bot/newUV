import React from 'react';
import { AlertTriangle, ArrowUpRight } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { buildAnomalyCardContent, DEV_CONTEXT } from '../lib/narratives';
import { formatBoroughName } from '../lib/stats';

export function AnomalyPanel() {
  const {
    anomalies,
    meta,
    clearFilters,
    setFilterPatch,
    setActiveTab,
    setActiveChart,
    focusRequestRow,
  } = useOperations();

  const topAnomaly = anomalies[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Anomaly Detection
          </h1>
          <p className="mt-0.5 text-xs md:text-sm text-slate-500 dark:text-slate-400">
            Rolling baseline spike check across {meta?.dayCount || 4}-day extract window.
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Detected Day-Over-Day Anomalies
          </div>
          <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {anomalies.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Threshold: z-score &ge; 2.0, +30% change, &ge; 10 latest-day requests
          </div>
        </div>

        <div className="p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Highest Magnitude Spike
          </div>
          {topAnomaly ? (
            <>
              <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
                +{Math.round(topAnomaly.pctChange)}% · {formatBoroughName(topAnomaly.borough)}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {topAnomaly.problem} ({topAnomaly.latestCount} vs {topAnomaly.baselineMean.toFixed(1)}/day)
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              No spikes exceed threshold in this extract
            </div>
          )}
        </div>
      </div>

      {/* Anomaly Cards */}
      {anomalies.length === 0 ? (
        <div className="p-10 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center text-sm text-slate-500 dark:text-slate-400">
          No statistically significant spikes detected (requires &ge;2 days and z-score &ge; 2.0).
        </div>
      ) : (
        <div className="space-y-3">
          {anomalies.slice(0, 10).map((a) => {
            const { html, severity, zScore } = buildAnomalyCardContent(a, DEV_CONTEXT);
            return (
              <article
                key={a.id}
                className={`anomaly-item anomaly-${severity} p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
              >
                <div className="space-y-2">
                  <div className="anomaly-header">
                    <AlertTriangle
                      aria-hidden="true"
                      className={`w-4 h-4 shrink-0 ${
                        severity === 'high' || severity === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <span className={`anomaly-badge ${severity}`}>
                      {severity.toUpperCase()}
                    </span>
                    <span className="anomaly-zscore">z = {zScore.toFixed(1)}</span>
                  </div>

                  <div
                    className="anomaly-narrative"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />

                  {a.sampleKeys.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Traceable keys:</span>
                      {a.sampleKeys.slice(0, 4).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => focusRequestRow(k, true)}
                          className="font-mono text-teal-700 dark:text-teal-400 hover:underline cursor-pointer focus-ring rounded"
                        >
                          #{k}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      clearFilters();
                      setFilterPatch({ borough: a.borough, problem: a.problem, day: a.latestDay });
                      setActiveChart('timeline');
                      setActiveTab('viz');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-md cursor-pointer focus-ring"
                  >
                    <span>View in Visualizations</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Methodology Footer */}
      <footer className="p-4 rounded-lg bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <strong>Methodology &amp; Limits:</strong> Compares each Borough × Problem pair on the latest
        date against prior days in the extract using z-score &ge; 2.0 (variance floored to avoid
        zero-variance noise). Because a 4-day extract lacks prior-week same-day controls, treat spikes
        as triage hypotheses to verify against DOT street work permits, weather alerts, or local
        events.
      </footer>
    </div>
  );
}
