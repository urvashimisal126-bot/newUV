import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeAgedRecords,
  computeBoroughComparison,
  computeCategorySummary,
  computePriorityRecommendations,
  filterServiceRecords,
} from '../lib/analytics';
import { buildMappingInspection } from '../lib/classifier';
import { toDayKey } from '../lib/dates';
import type { SpeechLanguage } from '../lib/speech';
import {
  detectColumnMapping,
  exportRecordsToCsv,
  parseCsvTextToRawTable,
  processRawDataset,
  readUploadedFile,
  type RawLoadedTable,
} from '../lib/fileParser';
import {
  DEFAULT_FILTERS,
  type AgedRecordItem,
  type BoroughComparisonRow,
  type CategorySummaryRow,
  type ClassificationMappingInspection,
  type ColumnMapping,
  type GlobalFilterState,
  type PageId,
  type PriorityRecommendation,
  type ProcessingReport,
  type ServiceRecord,
} from '../types/dataset';

interface ReviewContextValue {
  activePage: PageId;
  setActivePage: (p: PageId) => void;

  rawTable: RawLoadedTable | null;
  mapping: ColumnMapping;
  updateColumnMapping: (patch: Partial<ColumnMapping>) => void;
  resetAutoMapping: () => void;

  records: ServiceRecord[];
  report: ProcessingReport | null;

  analysisDateStr: string;
  setAnalysisDateStr: (dateStr: string) => void;
  analysisRefTs: number | null;

  uploadProgress: number;
  processingState: 'idle' | 'reading' | 'processing' | 'ready' | 'error';
  uploadError: string | null;

  loadSampleExtract: (navigateTo?: PageId) => Promise<boolean>;
  uploadFile: (file: File, navigateTo?: PageId) => Promise<boolean>;

  filters: GlobalFilterState;
  setFilterPatch: (patch: Partial<GlobalFilterState>) => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;

  filteredRecords: ServiceRecord[];
  boroughRows: BoroughComparisonRow[];
  categoryRows: CategorySummaryRow[];
  agedRecords: AgedRecordItem[];
  recommendations: PriorityRecommendation[];
  mappingInspections: ClassificationMappingInspection[];

  filterOptions: {
    boroughs: string[];
    categories: string[];
    rawTypes: string[];
    minDay: string;
    maxDay: string;
  };

  selectedRecordId: string | null;
  setSelectedRecordId: (id: string | null) => void;
  inspectRecordsWithFilter: (patch: Partial<GlobalFilterState>, recordId?: string) => void;
  exportFilteredCsv: (filenamePrefix?: string) => void;

  lastProcessedTs: number | null;
  toastMessage: string | null;
  toastTone: 'info' | 'error';
  showToast: (msg: string, tone?: 'info' | 'error') => void;
  voiceLanguage: SpeechLanguage;
  setVoiceLanguage: (lang: SpeechLanguage) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ReviewContext = createContext<ReviewContextValue | null>(null);

const EMPTY_MAPPING: ColumnMapping = {
  uniqueId: null,
  createdDate: null,
  closedDate: null,
  complaintType: null,
  descriptor: null,
  borough: null,
  status: null,
  agency: null,
};

export function ReviewProvider({ children }: { children: React.ReactNode }) {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [rawTable, setRawTable] = useState<RawLoadedTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING);
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [report, setReport] = useState<ProcessingReport | null>(null);
  const [lastProcessedTs, setLastProcessedTs] = useState<number | null>(null);

  const [analysisDateStr, setAnalysisDateStr] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [processingState, setProcessingState] = useState<
    'idle' | 'reading' | 'processing' | 'ready' | 'error'
  >('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<GlobalFilterState>(DEFAULT_FILTERS);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'info' | 'error'>('info');
  const [voiceLanguage, setVoiceLanguage] = useState<SpeechLanguage>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    return window.localStorage.getItem('uvlens_theme') === 'dark' ? 'dark' : 'light';
  });
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('uvlens_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const showToast = useCallback((msg: string, tone: 'info' | 'error' = 'info') => {
    setToastMessage(msg);
    setToastTone(tone);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(null), 3400);
  }, []);

  const applyProcessedTable = useCallback(
    (table: RawLoadedTable, nextMapping: ColumnMapping) => {
      const processed = processRawDataset(table, nextMapping);
      setRawTable(table);
      setMapping(nextMapping);
      setRecords(processed.records);
      setReport(processed.report);
      setLastProcessedTs(Date.now());
      setFilters(DEFAULT_FILTERS);
      setSelectedRecordId(null);

      if (processed.report.maxCreatedTs !== null) {
        setAnalysisDateStr(toDayKey(processed.report.maxCreatedTs));
      } else {
        setAnalysisDateStr('');
      }
      return processed;
    },
    []
  );

  const loadSampleExtract = useCallback(
    async (navigateTo?: PageId) => {
      setProcessingState('reading');
      setUploadProgress(20);
      setUploadError(null);
      try {
        const res = await fetch('/data/request.csv');
        if (!res.ok) throw new Error('Unable to fetch bundled data/request.csv.');
        const text = await res.text();
        setUploadProgress(55);
        const raw = await parseCsvTextToRawTable(
          text,
          'request.csv',
          text.length,
          'sample',
          (p) => setUploadProgress(Math.max(55, p))
        );
        setProcessingState('processing');
        const autoMap = detectColumnMapping(raw.headers);
        applyProcessedTable(raw, autoMap);
        setProcessingState('ready');
        setUploadProgress(100);
        showToast(`Loaded request.csv (${raw.rows.length.toLocaleString()} records)`);
        if (navigateTo) setActivePage(navigateTo);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load sample dataset.';
        setProcessingState('error');
        setUploadError(msg);
        showToast(msg, 'error');
        return false;
      }
    },
    [applyProcessedTable, showToast]
  );

  const uploadFile = useCallback(
    async (file: File, navigateTo?: PageId) => {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
        const msg = 'Unsupported file format. Please upload a .csv, .xlsx, or .xls file.';
        setProcessingState('error');
        setUploadError(msg);
        showToast(msg, 'error');
        return false;
      }

      setProcessingState('reading');
      setUploadProgress(10);
      setUploadError(null);
      try {
        const raw = await readUploadedFile(file, (pct) => setUploadProgress(pct));
        setProcessingState('processing');
        const autoMap = detectColumnMapping(raw.headers);
        applyProcessedTable(raw, autoMap);
        setProcessingState('ready');
        setUploadProgress(100);
        showToast(`Processed "${file.name}" (${raw.rows.length.toLocaleString()} raw rows)`);
        if (navigateTo) setActivePage(navigateTo);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to process uploaded file.';
        setProcessingState('error');
        setUploadError(msg);
        showToast(msg, 'error');
        return false;
      }
    },
    [applyProcessedTable, showToast]
  );

  // Hydrate bundled 8,000-record dataset silently on first load so analytics pages work immediately if visited
  useEffect(() => {
    if (!rawTable && processingState === 'idle') {
      void loadSampleExtract();
    }
  }, [rawTable, processingState, loadSampleExtract]);

  const updateColumnMapping = useCallback(
    (patch: Partial<ColumnMapping>) => {
      if (!rawTable) return;
      const next = { ...mapping, ...patch };
      applyProcessedTable(rawTable, next);
      showToast('Updated column mapping and recalculated dataset');
    },
    [rawTable, mapping, applyProcessedTable, showToast]
  );

  const resetAutoMapping = useCallback(() => {
    if (!rawTable) return;
    const autoMap = detectColumnMapping(rawTable.headers);
    applyProcessedTable(rawTable, autoMap);
    showToast('Restored automatic column mapping');
  }, [rawTable, applyProcessedTable, showToast]);

  const analysisRefTs = useMemo(() => {
    if (!report) return null;
    if (analysisDateStr) {
      const parsed = new Date(`${analysisDateStr}T23:59:59`).getTime();
      if (!Number.isNaN(parsed)) {
        if (report.maxCreatedTs !== null && analysisDateStr === toDayKey(report.maxCreatedTs)) {
          return report.maxCreatedTs;
        }
        return parsed;
      }
    }
    return report.maxCreatedTs;
  }, [report, analysisDateStr]);

  const setFilterPatch = useCallback((patch: Partial<GlobalFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setSelectedRecordId(null);
  }, []);

  const hasActiveFilters = useMemo(
    () =>
      filters.borough !== 'ALL' ||
      filters.category !== 'ALL' ||
      filters.statusGroup !== 'ALL' ||
      filters.dateFrom !== '' ||
      filters.dateTo !== '' ||
      filters.rawComplaintType !== 'ALL' ||
      filters.search.trim() !== '',
    [filters]
  );

  const filteredRecords = useMemo(
    () => filterServiceRecords(records, filters),
    [records, filters]
  );

  const boroughRows = useMemo(
    () => computeBoroughComparison(filteredRecords, analysisRefTs),
    [filteredRecords, analysisRefTs]
  );

  const categoryRows = useMemo(
    () => computeCategorySummary(filteredRecords),
    [filteredRecords]
  );

  const agedRecords = useMemo(
    () => computeAgedRecords(filteredRecords, analysisRefTs),
    [filteredRecords, analysisRefTs]
  );

  const recommendations = useMemo(
    () => computePriorityRecommendations(filteredRecords, boroughRows, categoryRows, agedRecords),
    [filteredRecords, boroughRows, categoryRows, agedRecords]
  );

  const mappingInspections = useMemo(
    () => buildMappingInspection(filteredRecords),
    [filteredRecords]
  );

  const filterOptions = useMemo(() => {
    const bSet = new Set<string>();
    const cSet = new Set<string>();
    const rtSet = new Set<string>();
    const days: string[] = [];

    for (const r of records) {
      bSet.add(r.borough);
      cSet.add(r.category);
      if (r.complaintTypeRaw) rtSet.add(r.complaintTypeRaw);
      if (r.dayKey) days.push(r.dayKey);
    }
    days.sort();

    return {
      boroughs: Array.from(bSet).sort(),
      categories: Array.from(cSet).sort(),
      rawTypes: Array.from(rtSet).sort(),
      minDay: days[0] || '',
      maxDay: days[days.length - 1] || '',
    };
  }, [records]);

  const inspectRecordsWithFilter = useCallback(
    (patch: Partial<GlobalFilterState>, recordId?: string) => {
      setFilters({ ...DEFAULT_FILTERS, ...patch });
      setSelectedRecordId(recordId || null);
      setActivePage('evidence');
    },
    []
  );

  const exportFilteredCsv = useCallback(
    (prefix = '311_evidence') => {
      if (filteredRecords.length === 0) {
        showToast('No matching records in active view to export');
        return;
      }
      exportRecordsToCsv(filteredRecords, `${prefix}_${new Date().toISOString().slice(0, 10)}.csv`);
      showToast(`Exported ${filteredRecords.length.toLocaleString()} records to CSV`);
    },
    [filteredRecords, showToast]
  );

  const value: ReviewContextValue = {
    activePage,
    setActivePage,
    rawTable,
    mapping,
    updateColumnMapping,
    resetAutoMapping,
    records,
    report,
    analysisDateStr,
    setAnalysisDateStr,
    analysisRefTs,
    uploadProgress,
    processingState,
    uploadError,
    loadSampleExtract,
    uploadFile,
    filters,
    setFilterPatch,
    clearFilters,
    hasActiveFilters,
    filteredRecords,
    boroughRows,
    categoryRows,
    agedRecords,
    recommendations,
    mappingInspections,
    filterOptions,
    selectedRecordId,
    setSelectedRecordId,
    inspectRecordsWithFilter,
    exportFilteredCsv,
    lastProcessedTs,
    toastMessage,
    toastTone,
    showToast,
    voiceLanguage,
    setVoiceLanguage,
    theme,
    toggleTheme,
  };

  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}

export function useReview() {
  const ctx = useContext(ReviewContext);
  if (!ctx) throw new Error('useReview must be used within ReviewProvider');
  return ctx;
}
