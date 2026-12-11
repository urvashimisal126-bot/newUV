import React from 'react';
import { ArrowRight, CheckCircle2, Clock, FileText, Scale, ShieldAlert, UploadCloud } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';

export function WelcomePage() {
  const { setActivePage, loadSampleExtract, report } = useReview();

  return (
    <div className="space-y-6">
      <section className="p-7 md:p-9 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_2px_8px_rgba(16,27,53,0.04)] hero-grid-bg space-y-6">
        <div className="max-w-3xl space-y-3">
          <div className="text-xs font-semibold text-[#4263EB] tracking-wide">
            NYC Civic-Tech Intelligence Platform
          </div>
          <h1 className="font-display text-2xl md:text-4xl font-bold tracking-tight text-[#101B35]">
            311 Priority Review Assistant
          </h1>
          <p className="text-base md:text-lg font-medium text-slate-700">
            Turning Citizen Complaints into Actionable Insights.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Built for morning-shift analysts reviewing thousands of 311 service requests. Move beyond
            raw borough volume counts to compare boroughs fairly, inspect aging unresolved requests,
            trace every statistic back to source records, and produce an evidence-backed shift handoff.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#4263EB] hover:bg-[#3654D1] rounded-xl transition-colors cursor-pointer focus-ring shadow-[0_4px_12px_rgba(66,99,235,0.28)]"
          >
            <span>Open Intelligence Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActivePage('upload')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#101B35] bg-white border border-[#E7EAF2] hover:bg-slate-50 rounded-xl transition-colors cursor-pointer focus-ring"
          >
            <UploadCloud className="w-4 h-4 text-[#14B8A6]" />
            <span>Upload CSV / Excel File</span>
          </button>

          <button
            type="button"
            onClick={() => void loadSampleExtract('dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl transition-colors cursor-pointer focus-ring"
          >
            <span>Reload 8,000-Record Sample</span>
          </button>
        </div>

        {report && (
          <div className="pt-4 border-t border-[#E7EAF2] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Active dataset ready
            </span>
            <span className="font-mono text-[#101B35]">{report.fileName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{report.validRecords.toLocaleString()} valid records</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{report.distinctDays.length} sampled dates</span>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#4263EB] flex items-center justify-center">
            <Scale className="w-4.5 h-4.5" />
          </div>
          <h2 className="font-display text-sm font-semibold text-[#101B35]">
            Fair Borough Comparison
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            High complaint totals in Brooklyn do not automatically indicate the worst backlog. Compare
            sample share alongside Open Request Percentage (among known statuses) and oldest unresolved age.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#14B8A6] flex items-center justify-center">
            <Clock className="w-4.5 h-4.5" />
          </div>
          <h2 className="font-display text-sm font-semibold text-[#101B35]">
            Aging &amp; Transparent Rules
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Status values are never guessed—Unknown statuses are tracked separately from Open and
            Closed. Every priority suggestion traces directly to underlying Unique IDs in Evidence Explorer.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#5B8DEF] flex items-center justify-center">
            <FileText className="w-4.5 h-4.5" />
          </div>
          <h2 className="font-display text-sm font-semibold text-[#101B35]">
            Sample-Scoped Shift Handoff
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Generate, edit, and export a structured Shift Handoff Report as PDF alongside supporting CSV
            records, explicitly documenting sample boundaries and data quality warnings.
          </p>
        </div>
      </section>

      <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
        <div className="flex items-center gap-2 text-[#101B35]">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <h2 className="font-display text-sm font-semibold">
            Bundled Extract Scope &amp; Limitations
          </h2>
        </div>
        <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-5 leading-relaxed">
          <li>
            The bundled sample comes from NYC Open Data (311 Service Requests) covering 8,000 sampled records:
            2,000 each from August 4, August 12, August 21, and August 30, 2026.
          </li>
          <li>
            Only 7 selected columns are included (<span className="font-mono">Unique Key, Created Date, Closed Date, Agency, Problem, Borough, Status</span>); street addresses and geographic coordinates are omitted.
          </li>
          <li>
            This extract is an early multi-date slice and must not be represented as the complete NYC service-request population or used to compute population-based rates without reliable denominators.
          </li>
        </ul>
      </section>
    </div>
  );
}
