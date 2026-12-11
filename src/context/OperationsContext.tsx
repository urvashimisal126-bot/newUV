import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CsvValidationError, exportRequestsToCsv, parse311Csv } from '../lib/csv';
import {
  computeAnomalies,
  computeBoroughStats,
  computeExtractDiff,
  computeKpis,
  computeMorningInsights,
  computeProblemsBreakdown,
  computeTimelineStats,
  computeAgingHeatmap,
  filterRequests,
  type ProblemBoroughRow,
} from '../lib/stats';
import {
  DEFAULT_FILTERS,
  type AnomalyItem,
  type BoroughNormMode,
  type BoroughStat,
  type ChartView,
  type DashboardTab,
  type DatasetMeta,
  type DensityMode,
  type ExtractDiff,
  type FilterState,
  type HeatmapCell,
  type KpiSummary,
  type MorningInsight,
  type ServiceRequest,
  type ThemePreference,
  type TimelinePoint,
} from '../types/requests';

export type AppView = 'landing' | 'dashboard';

interface OperationsContextValue {
  view: AppView;
  setView: (v: AppView) => void;
  activeTab: DashboardTab;
  setActiveTab: (t: DashboardTab) => void;
  activeChart: ChartView;
  setActiveChart: (c: ChartView) => void;
  normMode: BoroughNormMode;
  setNormMode: (m: BoroughNormMode) => void;
  compareOnBoroughChart: boolean;
  setCompareOnBoroughChart: (v: boolean) => void;

  requests: ServiceRequest[];
  meta: DatasetMeta | null;
  baselineRequests: ServiceRequest[];
  baselineMeta: DatasetMeta | null;
  loadingData: boolean;
  uploadError: { message: string; missingColumns: string[]; detectedHeaders: string[] } | null;
  clearUploadError: () => void;

  filters: FilterState;
  setFilterPatch: (patch: Partial<FilterState>) => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;

  filteredRequests: ServiceRequest[];
  allKpis: KpiSummary;
  filteredKpis: KpiSummary;
  boroughStats: BoroughStat[];
  baselineBoroughStats: BoroughStat[];
  timeline: TimelinePoint[];
  heatmap: { boroughs: string[]; problems: string[]; cells: HeatmapCell[] };
  problemsBreakdown: ProblemBoroughRow[];
  anomalies: AnomalyItem[];
  insights: MorningInsight[];
  extractDiff: ExtractDiff | null;

  filterOptions: {
    boroughs: string[];
    problems: string[];
    agencies: string[];
    days: string[];
  };

  highlightedKey: string | null;
  focusRequestRow: (uniqueKey: string, ensureVisible?: boolean) => void;

  loadSampleDataset: () => Promise<boolean>;
  loadCsvText: (text: string, fileName: string) => Promise<boolean>;
  loadSampleBaseline: () => Promise<boolean>;
  loadBaselineCsvText: (text: string, fileName: string) => Promise<boolean>;
  swapExtracts: () => void;
  clearBaseline: () => void;
  exportFilteredCsv: (prefix?: string) => void;

  theme: ThemePreference;
  setTheme: (t: ThemePreference) => void;
  density: DensityMode;
  setDensity: (d: DensityMode) => void;

  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  copilotPromptQueue: string | null;
  consumeCopilotPrompt: () => void;
  askCopilot: (prompt: string) => void;

  handoffOpen: boolean;
  setHandoffOpen: (open: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  copilotInputRef: React.RefObject<HTMLTextAreaElement | null>;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);

const THEME_STORAGE_KEY = 'nyc311_theme_pref';
const DENSITY_STORAGE_KEY = 'nyc311_density_pref';
const SESSION_CSV_KEY = 'nyc311_uploaded_csv';
const SESSION_CSV_NAME_KEY = 'nyc311_uploaded_name';

function readInitialUrlState() {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname;
  const isDash = path.startsWith('/dashboard') || params.has('tab') || params.get('sample') === 'true';
  const tabParam = params.get('tab') as DashboardTab | null;
  const chartParam = params.get('chart') as ChartView | null;
  const normParam = params.get('norm') as BoroughNormMode | null;

  const filters: FilterState = {
    borough: params.get('borough') || 'ALL',
    problem: params.get('problem') || 'ALL',
    agency: params.get('agency') || 'ALL',
    status: params.get('status') || 'ALL',
    ageBucket: params.get('age') || 'ALL',
    day: params.get('day') || 'ALL',
    search: params.get('q') || '',
  };

  return {
    view: (isDash ? 'dashboard' : 'landing') as AppView,
    tab: (tabParam && ['brief', 'viz', 'compare', 'anomalies'].includes(tabParam)
      ? tabParam
      : 'brief') as DashboardTab,
    chart: (chartParam && ['boroughs', 'timeline', 'heatmap', 'problems'].includes(chartParam)
      ? chartParam
      : 'boroughs') as ChartView,
    norm: (normParam && ['absolute', 'per100k', 'perSqMi'].includes(normParam)
      ? normParam
      : 'absolute') as BoroughNormMode,
    filters,
  };
}

export function OperationsProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => readInitialUrlState(), []);

  const [view, setViewState] = useState<AppView>(initial.view);
  const [activeTab, setActiveTabState] = useState<DashboardTab>(initial.tab);
  const [activeChart, setActiveChartState] = useState<ChartView>(initial.chart);
  const [normMode, setNormModeState] = useState<BoroughNormMode>(initial.norm);
  const [compareOnBoroughChart, setCompareOnBoroughChart] = useState(false);

  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [baselineRequests, setBaselineRequests] = useState<ServiceRequest[]>([]);
  const [baselineMeta, setBaselineMeta] = useState<DatasetMeta | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [uploadError, setUploadError] = useState<{
    message: string;
    missingColumns: string[];
    detectedHeaders: string[];
  } | null>(null);

  const [filters, setFilters] = useState<FilterState>(initial.filters);
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);

  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
  });
  const [density, setDensityState] = useState<DensityMode>(() => {
    const saved = localStorage.getItem(DENSITY_STORAGE_KEY);
    return saved === 'compact' || saved === 'comfortable' ? saved : 'compact';
  });

  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotPromptQueue, setCopilotPromptQueue] = useState<string | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const copilotInputRef = useRef<HTMLTextAreaElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Theme application
  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
      root.classList.toggle('dark', isDark);
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(DENSITY_STORAGE_KEY, density);
  }, [density]);

  // URL Sync
  useEffect(() => {
    const params = new URLSearchParams();
    if (view === 'dashboard') {
      params.set('tab', activeTab);
      if (activeTab === 'viz') params.set('chart', activeChart);
      if (normMode !== 'absolute') params.set('norm', normMode);
      if (filters.borough !== 'ALL') params.set('borough', filters.borough);
      if (filters.problem !== 'ALL') params.set('problem', filters.problem);
      if (filters.agency !== 'ALL') params.set('agency', filters.agency);
      if (filters.status !== 'ALL') params.set('status', filters.status);
      if (filters.ageBucket !== 'ALL') params.set('age', filters.ageBucket);
      if (filters.day !== 'ALL') params.set('day', filters.day);
      if (filters.search) params.set('q', filters.search);
    }
    const qs = params.toString();
    const targetPath = view === 'dashboard' ? `/dashboard${qs ? `?${qs}` : ''}` : '/';
    const current = window.location.pathname + window.location.search;
    if (current !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
  }, [view, activeTab, activeChart, normMode, filters]);

  const loadSampleDataset = useCallback(async () => {
    setLoadingData(true);
    setUploadError(null);
    try {
      const res = await fetch('/data/requests.csv');
      if (!res.ok) throw new Error('Unable to load bundled sample extract.');
      const text = await res.text();
      const parsed = parse311Csv(text, 'nyc_311_4day_sample.csv', true);
      setRequests(parsed.requests);
      setMeta(parsed.meta);
      sessionStorage.removeItem(SESSION_CSV_KEY);
      sessionStorage.removeItem(SESSION_CSV_NAME_KEY);
      return true;
    } catch (err) {
      setUploadError({
        message: err instanceof Error ? err.message : 'Failed to parse sample CSV.',
        missingColumns: [],
        detectedHeaders: [],
      });
      return false;
    } finally {
      setLoadingData(false);
    }
  }, []);

  const loadCsvText = useCallback(async (text: string, fileName: string) => {
    setLoadingData(true);
    setUploadError(null);
    try {
      const parsed = parse311Csv(text, fileName, false);
      setRequests(parsed.requests);
      setMeta(parsed.meta);
      setFilters(DEFAULT_FILTERS);
      // Persist smaller files (< 3.5MB) in sessionStorage for refresh resilience
      if (text.length < 3_500_000) {
        try {
          sessionStorage.setItem(SESSION_CSV_KEY, text);
          sessionStorage.setItem(SESSION_CSV_NAME_KEY, fileName);
        } catch {
          // Ignore storage quota overflow
        }
      }
      return true;
    } catch (err) {
      if (err instanceof CsvValidationError) {
        setUploadError({
          message: err.message,
          missingColumns: err.missingColumns,
          detectedHeaders: err.detectedHeaders,
        });
      } else {
        setUploadError({
          message: err instanceof Error ? err.message : 'Unable to parse CSV file.',
          missingColumns: [],
          detectedHeaders: [],
        });
      }
      return false;
    } finally {
      setLoadingData(false);
    }
  }, []);

  const loadSampleBaseline = useCallback(async () => {
    try {
      const res = await fetch('/data/baseline_extract.csv');
      if (!res.ok) throw new Error('Failed to load baseline sample.');
      const text = await res.text();
      const parsed = parse311Csv(text, 'baseline_aug29_0600.csv', true);
      setBaselineRequests(parsed.requests);
      setBaselineMeta(parsed.meta);
      showToast(`Loaded baseline extract (${parsed.requests.length.toLocaleString()} rows)`);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load baseline extract.');
      return false;
    }
  }, [showToast]);

  const loadBaselineCsvText = useCallback(
    async (text: string, fileName: string) => {
      try {
        const parsed = parse311Csv(text, fileName, false);
        setBaselineRequests(parsed.requests);
        setBaselineMeta(parsed.meta);
        showToast(`Loaded baseline "${fileName}" (${parsed.requests.length.toLocaleString()} rows)`);
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid baseline CSV.');
        return false;
      }
    },
    [showToast]
  );

  const swapExtracts = useCallback(() => {
    if (baselineRequests.length === 0 || requests.length === 0) return;
    setRequests(baselineRequests);
    setMeta(baselineMeta);
    setBaselineRequests(requests);
    setBaselineMeta(meta);
    showToast('Swapped baseline and current extracts');
  }, [baselineRequests, baselineMeta, requests, meta, showToast]);

  const clearBaseline = useCallback(() => {
    setBaselineRequests([]);
    setBaselineMeta(null);
    setCompareOnBoroughChart(false);
    showToast('Cleared baseline extract');
  }, [showToast]);

  // Auto-hydrate on dashboard entry
  useEffect(() => {
    if (view === 'dashboard' && requests.length === 0 && !loadingData) {
      const savedCsv = sessionStorage.getItem(SESSION_CSV_KEY);
      const savedName = sessionStorage.getItem(SESSION_CSV_NAME_KEY);
      if (savedCsv && savedName) {
        loadCsvText(savedCsv, savedName);
      } else {
        loadSampleDataset();
      }
    }
  }, [view, requests.length, loadingData, loadCsvText, loadSampleDataset]);

  const setView = useCallback((v: AppView) => setViewState(v), []);
  const setActiveTab = useCallback((t: DashboardTab) => setActiveTabState(t), []);
  const setActiveChart = useCallback((c: ChartView) => setActiveChartState(c), []);
  const setNormMode = useCallback((m: BoroughNormMode) => setNormModeState(m), []);
  const setTheme = useCallback((t: ThemePreference) => setThemeState(t), []);
  const setDensity = useCallback((d: DensityMode) => setDensityState(d), []);

  const setFilterPatch = useCallback((patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setHighlightedKey(null);
  }, []);

  const hasActiveFilters = useMemo(
    () =>
      filters.borough !== 'ALL' ||
      filters.problem !== 'ALL' ||
      filters.agency !== 'ALL' ||
      filters.status !== 'ALL' ||
      filters.ageBucket !== 'ALL' ||
      filters.day !== 'ALL' ||
      filters.search.trim() !== '',
    [filters]
  );

  const filteredRequests = useMemo(
    () => filterRequests(requests, filters),
    [requests, filters]
  );

  const allKpis = useMemo(() => computeKpis(requests), [requests]);
  const filteredKpis = useMemo(() => computeKpis(filteredRequests), [filteredRequests]);
  const boroughStats = useMemo(() => computeBoroughStats(filteredRequests), [filteredRequests]);
  const baselineBoroughStats = useMemo(
    () => computeBoroughStats(baselineRequests),
    [baselineRequests]
  );
  const timeline = useMemo(() => computeTimelineStats(filteredRequests), [filteredRequests]);
  const heatmap = useMemo(() => computeAgingHeatmap(filteredRequests), [filteredRequests]);
  const problemsBreakdown = useMemo(
    () => computeProblemsBreakdown(filteredRequests),
    [filteredRequests]
  );
  const anomalies = useMemo(() => computeAnomalies(requests), [requests]);
  const insights = useMemo(
    () => computeMorningInsights(requests, anomalies),
    [requests, anomalies]
  );
  const extractDiff = useMemo(() => {
    if (baselineRequests.length === 0 || requests.length === 0) return null;
    return computeExtractDiff(baselineRequests, requests);
  }, [baselineRequests, requests]);

  const filterOptions = useMemo(() => {
    const bSet = new Set<string>();
    const pSet = new Set<string>();
    const aSet = new Set<string>();
    const dSet = new Set<string>();
    for (const r of requests) {
      bSet.add(r.borough);
      pSet.add(r.problem);
      aSet.add(r.agency);
      dSet.add(r.dayKey);
    }
    return {
      boroughs: Array.from(bSet).sort(),
      problems: Array.from(pSet).sort(),
      agencies: Array.from(aSet).sort(),
      days: Array.from(dSet).sort(),
    };
  }, [requests]);

  const focusRequestRow = useCallback(
    (uniqueKey: string, ensureVisible = false) => {
      if (ensureVisible) {
        setFilters(DEFAULT_FILTERS);
      }
      setHighlightedKey(uniqueKey);
      setActiveTabState('viz');
      showToast(`Focused request #${uniqueKey}`);
    },
    [showToast]
  );

  const exportFilteredCsv = useCallback(
    (prefix = 'nyc311_filtered') => {
      const target = filteredRequests.length > 0 ? filteredRequests : requests;
      const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '_');
      exportRequestsToCsv(target, `${safePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
      showToast(`Exported ${target.length.toLocaleString()} requests to CSV`);
    },
    [filteredRequests, requests, showToast]
  );

  const askCopilot = useCallback((prompt: string) => {
    setCopilotOpen(true);
    setCopilotPromptQueue(prompt);
  }, []);

  const consumeCopilotPrompt = useCallback(() => {
    setCopilotPromptQueue(null);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCopilotOpen((prev) => {
          const next = !prev;
          if (next) {
            window.setTimeout(() => copilotInputRef.current?.focus(), 60);
          }
          return next;
        });
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setViewState('dashboard');
        setActiveTabState('viz');
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        clearFilters();
        showToast('Cleared all filters');
        return;
      }

      if ((e.metaKey || e.ctrlKey) && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        setViewState('dashboard');
        const map: Record<string, DashboardTab> = {
          '1': 'brief',
          '2': 'viz',
          '3': 'compare',
          '4': 'anomalies',
        };
        setActiveTabState(map[e.key]);
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        else if (handoffOpen) setHandoffOpen(false);
        else if (copilotOpen) setCopilotOpen(false);
        return;
      }

      if (e.key === '?' && !isTyping && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearFilters, copilotOpen, handoffOpen, shortcutsOpen, showToast]);

  const value: OperationsContextValue = {
    view,
    setView,
    activeTab,
    setActiveTab,
    activeChart,
    setActiveChart,
    normMode,
    setNormMode,
    compareOnBoroughChart,
    setCompareOnBoroughChart,
    requests,
    meta,
    baselineRequests,
    baselineMeta,
    loadingData,
    uploadError,
    clearUploadError: () => setUploadError(null),
    filters,
    setFilterPatch,
    clearFilters,
    hasActiveFilters,
    filteredRequests,
    allKpis,
    filteredKpis,
    boroughStats,
    baselineBoroughStats,
    timeline,
    heatmap,
    problemsBreakdown,
    anomalies,
    insights,
    extractDiff,
    filterOptions,
    highlightedKey,
    focusRequestRow,
    loadSampleDataset,
    loadCsvText,
    loadSampleBaseline,
    loadBaselineCsvText,
    swapExtracts,
    clearBaseline,
    exportFilteredCsv,
    theme,
    setTheme,
    density,
    setDensity,
    copilotOpen,
    setCopilotOpen,
    copilotPromptQueue,
    consumeCopilotPrompt,
    askCopilot,
    handoffOpen,
    setHandoffOpen,
    shortcutsOpen,
    setShortcutsOpen,
    toastMessage,
    showToast,
    searchInputRef,
    copilotInputRef,
  };

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const ctx = useContext(OperationsContext);
  if (!ctx) throw new Error('useOperations must be used inside OperationsProvider');
  return ctx;
}
