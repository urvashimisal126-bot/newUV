import React from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import type { ColumnMapping } from '../../types/dataset';
import { DataSectionSwitcher } from '../ui/CivicUI';

const MAPPING_FIELDS: { key: keyof ColumnMapping; label: string; hint: string }[] = [
  { key: 'uniqueId', label: 'Unique Complaint ID', hint: 'Used for deduplication and record tracing' },
  { key: 'createdDate', label: 'Created Date', hint: 'Used for date range filters and aging calculations' },
  { key: 'closedDate', label: 'Closed Date', hint: 'Optional completion timestamp' },
  { key: 'complaintType', label: 'Complaint Type / Problem', hint: 'Primary input for complaint classification' },
  { key: 'descriptor', label: 'Descriptor / Detail', hint: 'Fallback text for keyword classification' },
  { key: 'borough', label: 'Borough', hint: 'Required for Fair Borough Comparison' },
  { key: 'status', label: 'Status', hint: 'Required for Open/Closed/Unknown and Aging' },
  { key: 'agency', label: 'Agency / Department', hint: 'Optional municipal agency code' },
];

export function ValidationPage() {
  const {
    rawTable,
    mapping,
    updateColumnMapping,
    resetAutoMapping,
    report,
    setActivePage,
  } = useReview();

  if (!rawTable || !report) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-[#E7EAF2] text-center space-y-3">
        <p className="text-sm text-slate-600">No dataset loaded yet.</p>
        <button
          type="button"
          onClick={() => setActivePage('upload')}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#4263EB] rounded-xl cursor-pointer"
        >
          Go to Dataset Upload
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
            Column Mapping &amp; Data Validation
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify auto-detected columns, review quality diagnostics, or remap headers manually.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <DataSectionSwitcher />
          <button
            type="button"
            onClick={resetAutoMapping}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101B35] bg-white border border-[#E7EAF2] hover:bg-slate-50 rounded-xl cursor-pointer shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#4263EB]" />
            <span>Re-run Auto Detection</span>
          </button>
        </div>
      </div>

      {/* Record Counts & Quality Summary */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="text-xs text-slate-500">Raw Rows Read</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#101B35]">
            {report.totalRawRows.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="text-xs text-slate-500">Valid Records</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {report.validRecords.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="text-xs text-slate-500">Duplicates / Empty</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#101B35]">
            {(report.duplicateIdsSkipped + report.rejectedEmptyRows).toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="text-xs text-slate-500">Invalid Created Dates</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
            {report.invalidCreatedDateCount.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)]">
          <div className="text-xs text-slate-500">Unknown / Missing Boro</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#101B35]">
            {report.unknownStatusCount.toLocaleString()} / {report.missingBoroughCount.toLocaleString()}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Manual Column Mapper */}
        <section className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#101B35]">
              Column Mapping ({rawTable.headers.length} source columns detected)
            </h2>
          </div>

          <div className="divide-y divide-[#E7EAF2]">
            {MAPPING_FIELDS.map((field) => (
              <div
                key={field.key}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-semibold text-[#101B35]">{field.label}</div>
                  <div className="text-[11px] text-slate-500">{field.hint}</div>
                </div>
                <select
                  aria-label={`Map column for ${field.label}`}
                  value={mapping[field.key] || ''}
                  onChange={(e) =>
                    updateColumnMapping({ [field.key]: e.target.value || null })
                  }
                  className="h-9 min-w-[220px] px-3 text-xs rounded-xl border border-[#E7EAF2] bg-[#F5F7FC] text-[#101B35] focus-ring cursor-pointer"
                >
                  <option value="">(Unmapped / Unavailable)</option>
                  {rawTable.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Availability, Warnings & Status Breakdown */}
        <div className="lg:col-span-5 space-y-5">
          <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#101B35]">
              Dependent Feature Availability
            </h2>
            <ul className="space-y-2.5 text-xs">
              {[
                { label: 'Fair Borough Comparison', ok: report.featureAvailability.boroughComparison },
                { label: 'Aging & Unresolved Analysis', ok: report.featureAvailability.agingAnalysis },
                { label: 'Complaint Classification', ok: report.featureAvailability.classification },
                { label: 'Unique ID Deduplication', ok: report.featureAvailability.deduplication },
              ].map((item) => (
                <li key={item.label} className="flex items-center justify-between">
                  <span className="text-slate-700">{item.label}</span>
                  {item.ok ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Enabled
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
                      <XCircle className="w-3.5 h-3.5" /> Disabled
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {report.featureAvailability.reasons.length > 0 && (
              <div className="pt-2 border-t border-[#E7EAF2] text-xs text-red-700 space-y-1">
                {report.featureAvailability.reasons.map((r) => (
                  <p key={r}>• {r}</p>
                ))}
              </div>
            )}
          </section>

          <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#101B35]">
              Data Quality Warnings
            </h2>
            {report.warnings.length === 0 ? (
              <p className="text-xs text-emerald-700">
                No missing boroughs, unknown statuses, duplicate IDs, or invalid timestamps found.
              </p>
            ) : (
              <ul className="space-y-2 text-xs text-amber-950">
                {report.warnings.map((w, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-600 shrink-0" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="p-5 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#101B35]">
              Raw Status Normalization Audit
            </h2>
            <p className="text-[11px] text-slate-500">
              Only explicitly recognized statuses map to Open or Closed; unrecognized strings are tracked as Unknown.
            </p>
            <div className="max-h-48 overflow-y-auto divide-y divide-[#E7EAF2] text-xs">
              {report.distinctStatusValues.map((sv) => (
                <div key={sv.statusRaw} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[#101B35] truncate">{sv.statusRaw}</span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-semibold capitalize ${
                        sv.normalized === 'open'
                          ? 'text-amber-700'
                          : sv.normalized === 'closed'
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {sv.normalized}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {sv.count.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
