import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Loader2,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { DataSectionSwitcher } from '../ui/CivicUI';

export function UploadPage() {
  const {
    uploadFile,
    loadSampleExtract,
    uploadProgress,
    processingState,
    uploadError,
    report,
    setActivePage,
  } = useReview();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [attemptedFile, setAttemptedFile] = useState<string | null>(null);

  const onFile = async (f: File) => {
    setAttemptedFile(f.name);
    await uploadFile(f);
  };

  const isBusy = processingState === 'reading' || processingState === 'processing';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101B35] tracking-tight">
            Dataset Upload &amp; Ingestion
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ingest a NYC 311 CSV or Excel export for client-side normalization, column detection, and analysis.
          </p>
        </div>

        <DataSectionSwitcher />
      </div>

      {/* Transparency Note */}
      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-start gap-3 text-xs text-[#101B35]">
        <ShieldCheck className="w-4 h-4 text-[#4263EB] mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          <strong className="font-semibold">Strict Source Fidelity:</strong> This platform analyzes{' '}
          only the records present in your uploaded dataset (or the bundled 8,000-record sample). No metrics,
          records, or borough totals are ever fabricated or extrapolated beyond your file.
        </p>
      </div>

      {/* Drag & Drop Zone */}
      <div
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void onFile(f);
        }}
        className={`relative overflow-hidden p-10 rounded-2xl border-2 border-dashed transition-all duration-200 bg-white hero-grid-bg text-center space-y-5 focus-ring shadow-[0_1px_4px_rgba(16,27,53,0.04)] ${
          dragOver
            ? 'border-[#4263EB] bg-indigo-50/40 scale-[1.005]'
            : 'border-slate-300 hover:border-[#5B8DEF]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
            e.target.value = '';
          }}
        />

        <div
          className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center transition-colors ${
            isBusy
              ? 'bg-[#4263EB] text-white'
              : dragOver
              ? 'bg-[#4263EB] text-white'
              : 'bg-[#101B35] text-[#67D5E5]'
          }`}
        >
          {isBusy ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : (
            <UploadCloud className="w-7 h-7" />
          )}
        </div>

        <div className="space-y-1.5 max-w-lg mx-auto">
          <h2 className="font-display text-lg font-bold text-[#101B35]">
            {isBusy ? 'Processing your dataset...' : 'Drop your dataset here'}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Supported formats: <span className="font-mono font-medium text-[#101B35]">.csv</span>,{' '}
            <span className="font-mono font-medium text-[#101B35]">.xlsx</span>, and{' '}
            <span className="font-mono font-medium text-[#101B35]">.xls</span>. Column names are detected
            automatically and can be remapped anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#4263EB] hover:bg-[#3654D1] rounded-xl cursor-pointer transition-colors shadow-[0_4px_12px_rgba(66,99,235,0.28)] disabled:opacity-60"
          >
            Browse Files
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void loadSampleExtract('dashboard')}
            className="px-5 py-2.5 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl cursor-pointer transition-colors disabled:opacity-60"
          >
            Load Bundled Sample (8,000 records)
          </button>
        </div>
      </div>

      {/* Processing Progress & Validation Results */}
      {(processingState !== 'idle' || report) && (
        <section
          className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-5"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#101B35] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4.5 h-4.5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#101B35]">
                  {processingState === 'error'
                    ? attemptedFile || 'Upload Failed'
                    : report
                    ? report.fileName
                    : attemptedFile || 'Processing upload...'}
                </div>
                {report && processingState !== 'error' && (
                  <div className="font-mono text-xs text-slate-500">
                    {(report.fileSizeBytes / 1024).toFixed(1)} KB · {report.fileType.toUpperCase()}
                  </div>
                )}
              </div>
            </div>

            <span className="font-mono text-xs font-semibold text-slate-700 capitalize">
              {processingState} ({uploadProgress}%)
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                processingState === 'error'
                  ? 'bg-red-600'
                  : processingState === 'ready'
                  ? 'bg-[#14B8A6]'
                  : 'bg-[#4263EB]'
              }`}
              style={{ width: `${uploadProgress}%` }}
            />
          </div>

          {uploadError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-900"
            >
              <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
              <div>
                <span className="font-medium">{uploadError}</span>
                {report && (
                  <span className="block mt-1 text-red-700">
                    Previously loaded dataset ({report.fileName}) remains active.
                  </span>
                )}
              </div>
            </div>
          )}

          {report && processingState === 'ready' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
                  <div className="text-[11px] font-medium text-slate-500">Valid Records</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#101B35]">
                    {report.validRecords.toLocaleString()}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
                  <div className="text-[11px] font-medium text-slate-500">Duplicates Skipped</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#101B35]">
                    {report.duplicateIdsSkipped.toLocaleString()}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
                  <div className="text-[11px] font-medium text-slate-500">Missing Boroughs</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-700">
                    {report.missingBoroughCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
                  <div className="text-[11px] font-medium text-slate-500">Unknown Statuses</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-700">
                    {report.unknownStatusCount.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E7EAF2] text-xs">
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Validation complete · {report.distinctDays.length} sampled date(s) detected
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActivePage('validation')}
                    className="px-3.5 py-2 font-medium text-[#101B35] bg-[#F5F7FC] border border-[#E7EAF2] hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
                  >
                    Review Column Mapping
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('boroughs')}
                    className="px-3.5 py-2 font-semibold text-white bg-[#14B8A6] hover:bg-teal-600 rounded-xl cursor-pointer transition-colors"
                  >
                    Fair Borough Comparison
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('dashboard')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-[#4263EB] hover:bg-[#3654D1] rounded-xl cursor-pointer transition-colors"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
