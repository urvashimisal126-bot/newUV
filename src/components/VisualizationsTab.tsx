import React, { useState } from 'react';
import { Download, Maximize2, Minimize2 } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import type { ChartView } from '../types/requests';
import { FilterBar } from './FilterBar';
import { RequestTable } from './RequestTable';
import { AgingHeatmap } from './charts/AgingHeatmap';
import { BoroughChart } from './charts/BoroughChart';
import { ProblemsChart } from './charts/ProblemsChart';
import { TimelineChart } from './charts/TimelineChart';

const CHART_TABS: { id: ChartView; label: string }[] = [
  { id: 'boroughs', label: 'Boroughs' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'heatmap', label: 'Aging Heatmap' },
  { id: 'problems', label: 'Problems' },
];

export function VisualizationsTab() {
  const { activeChart, setActiveChart, exportFilteredCsv } = useOperations();
  const [fullscreenChart, setFullscreenChart] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Visualizations &amp; Record Trace
          </h1>
          <p className="mt-0.5 text-xs md:text-sm text-slate-500 dark:text-slate-400">
            Click any chart element to filter the adjacent request table.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportFilteredCsv('nyc311_viz_slice')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Slice</span>
          </button>
          <button
            type="button"
            onClick={() => setFullscreenChart((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
          >
            {fullscreenChart ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Split View</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Expand Chart</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sticky Filter Bar */}
      <FilterBar />

      {/* Chart Type Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {CHART_TABS.map((ct) => {
          const active = activeChart === ct.id;
          return (
            <button
              key={ct.id}
              type="button"
              onClick={() => setActiveChart(ct.id)}
              className={`px-3.5 py-2 text-xs md:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-ring ${
                active
                  ? 'border-teal-600 dark:border-teal-400 text-teal-700 dark:text-teal-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {ct.label}
            </button>
          );
        })}
      </div>

      {/* Split Layout: Chart Pane + Sticky Request Table */}
      <div
        className={
          fullscreenChart
            ? 'space-y-6'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
        }
      >
        <section
          aria-label="Active chart"
          className={`${
            fullscreenChart ? '' : 'lg:col-span-7'
          } p-5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700`}
        >
          {activeChart === 'boroughs' && <BoroughChart />}
          {activeChart === 'timeline' && <TimelineChart />}
          {activeChart === 'heatmap' && <AgingHeatmap />}
          {activeChart === 'problems' && <ProblemsChart />}
        </section>

        <aside className={fullscreenChart ? '' : 'lg:col-span-5 lg:sticky lg:top-20'}>
          <RequestTable title="Matching Requests" />
        </aside>
      </div>
    </div>
  );
}
