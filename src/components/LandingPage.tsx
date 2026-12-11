import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  GitCompareArrows,
  MessageSquareText,
  Upload,
} from 'lucide-react';
import { useOperations } from '../context/OperationsContext';

export function LandingPage() {
  const {
    loadSampleDataset,
    loadCsvText,
    setView,
    setActiveTab,
    loadingData,
    uploadError,
    clearUploadError,
    setShortcutsOpen,
  } = useOperations();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropZoneRef = useRef<HTMLDivElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const handleOpenSample = async () => {
    clearUploadError();
    const ok = await loadSampleDataset();
    if (ok) {
      setActiveTab('brief');
      setView('dashboard');
    }
  };

  const processFile = async (file: File) => {
    clearUploadError();
    setUploadSuccess(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      return;
    }
    const text = await file.text();
    const ok = await loadCsvText(text, file.name);
    if (ok) {
      setUploadSuccess(file.name);
      window.setTimeout(() => {
        setActiveTab('brief');
        setView('dashboard');
      }, 350);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const scrollToUpload = () => {
    dropZoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => dropZoneRef.current?.focus(), 250);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      {/* Top Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-ring rounded"
          >
            NYC 311 Ops
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#upload"
              onClick={(e) => {
                e.preventDefault();
                scrollToUpload();
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Upload Extract
            </a>
            <a
              href="#capabilities"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#limits"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleOpenSample}
              disabled={loadingData}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer disabled:opacity-60"
            >
              {loadingData ? 'Loading...' : 'Open Dashboard'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero + Inline Upload */}
      <main className="flex-1 hero-grid-bg hero-grid-animate">
        <section className="max-w-5xl mx-auto px-6 pt-16 pb-12 md:pt-20 md:pb-16">
          <div className="max-w-3xl">
            <h1
              className="font-display font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12]"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.25rem)', textWrap: 'balance' }}
            >
              Morning intelligence for NYC 311 operations
            </h1>

            <p className="mt-5 text-[17px] md:text-[18px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
              Upload a service-request export or launch the bundled 4-day sample. Separate high-volume
              boroughs from aging unresolved desks, trace every finding to individual Unique Keys, and
              draft a shift handoff in seconds.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleOpenSample}
                disabled={loadingData}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer disabled:opacity-60"
              >
                <span>{loadingData ? 'Parsing sample...' : 'Open Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={scrollToUpload}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/70 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload CSV</span>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-500 dark:text-slate-400">
              <span>NYC Open Data schema</span>
              <span aria-hidden="true">·</span>
              <span>CSV parsed entirely in browser</span>
              <span aria-hidden="true">·</span>
              <span>WCAG 2.1 AA contrast &amp; keyboard navigation</span>
            </div>
          </div>

          {/* Drag & Drop CSV Upload Zone */}
          <div
            id="upload"
            ref={dropZoneRef}
            tabIndex={0}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            aria-label="Drag and drop 311 CSV export"
            className={`mt-12 rounded-lg border transition-colors p-6 md:p-8 bg-white dark:bg-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.05)] focus-ring ${
              dragOver
                ? 'border-teal-600 dark:border-teal-400 bg-teal-50/40 dark:bg-teal-950/30'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center shrink-0 text-teal-700 dark:text-teal-400">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Drag and drop a 311 CSV extract
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Required columns: <span className="font-mono text-[13px]">Unique Key, Created Date, Closed Date, Agency, Problem, Borough, Status</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Also accepts <span className="font-mono">Complaint Type</span> · Max 500k rows · Parsed locally in browser
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loadingData}
                  className="px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
                >
                  Choose CSV File
                </button>
                <button
                  type="button"
                  onClick={handleOpenSample}
                  disabled={loadingData}
                  className="px-4 py-2 text-sm font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-ring cursor-pointer"
                >
                  Use Sample Data
                </button>
              </div>
            </div>

            {loadingData && (
              <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-700 space-y-2" aria-live="polite">
                <div className="h-3 w-48 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <div className="h-3 w-full bg-slate-100 dark:bg-slate-700/60 rounded animate-pulse" />
              </div>
            )}

            {uploadSuccess && (
              <div
                className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"
                aria-live="polite"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Parsed {uploadSuccess}. Opening dashboard...</span>
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                className="mt-5 p-4 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-300"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-medium">{uploadError.message}</p>
                    {uploadError.missingColumns.length > 0 && (
                      <p className="text-xs font-mono">
                        Missing: {uploadError.missingColumns.join(', ')}
                      </p>
                    )}
                    {uploadError.detectedHeaders.length > 0 && (
                      <p className="text-xs text-red-700 dark:text-red-400">
                        Detected headers: {uploadError.detectedHeaders.slice(0, 12).join(', ')}
                        {uploadError.detectedHeaders.length > 12 ? '…' : ''}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Feature Strip */}
        <section
          id="capabilities"
          className="max-w-5xl mx-auto px-6 py-12 border-t border-slate-200/80 dark:border-slate-800"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="p-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-150 hover:-translate-y-0.5">
              <div className="w-9 h-9 rounded bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Morning Brief &amp; Fair Normalization
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Distinguish high-volume intake from &gt;48h unresolved backlogs. Toggle borough counts
                between absolute volume, per 100k residents, and per square mile.
              </p>
            </article>

            <article className="p-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-150 hover:-translate-y-0.5">
              <div className="w-9 h-9 rounded bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <GitCompareArrows className="w-5 h-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Extract Diff &amp; Z-Score Anomalies
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Compare a prior shift snapshot against the current export to track New, Closed,
                Aged, and Reopened Unique Keys, plus rolling day-over-day spikes.
              </p>
            </article>

            <article className="p-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-150 hover:-translate-y-0.5">
              <div className="w-9 h-9 rounded bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <MessageSquareText className="w-5 h-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                AI Analyst Copilot &amp; Handoff
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Ask why a borough spiked, trigger live dashboard filters via tool calls, inspect
                underlying records, and export a structured Markdown shift handoff.
              </p>
            </article>
          </div>
        </section>

        {/* Scope & Limits Disclosure */}
        <section id="limits" className="max-w-5xl mx-auto px-6 pb-16">
          <div className="p-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Analytical Scope &amp; Comparison Limits
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              The bundled extract covers a 4-day operational slice (4,319 requests). Open-case ages
              are measured relative to the extract&apos;s latest timestamp rather than wall-clock
              today. A 4-day window surfaces acute spikes and &gt;48h agency stalls, but cannot separate
              weekday/weekend seasonality or multi-week trends; per-100k borough figures rely on 2020
              Census resident counts and do not adjust for daytime commuter influx.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span>NYC 311 Morning Operations</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://opendata.cityofnewyork.us/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              NYC Open Data
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Keyboard Shortcuts (?)
            </button>
          </div>
          <span>Client-side CSV processing · Shift handoff ready</span>
        </div>
      </footer>
    </div>
  );
}
