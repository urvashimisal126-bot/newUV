export interface ServiceRequest {
  uniqueKey: string;
  createdDate: string;
  createdTs: number;
  closedDate: string;
  closedTs: number | null;
  agency: string;
  agencyName: string;
  problem: string;
  problemDetail: string;
  borough: string;
  incidentAddress: string;
  streetName: string;
  crossStreet1: string;
  status: string;
  communityBoard: string;
  latitude?: number;
  longitude?: number;
  ageHours: number;
  isOpen: boolean;
  isOverdue48: boolean;
  dayKey: string;
}

export interface FilterState {
  borough: string;
  problem: string;
  agency: string;
  status: string;
  ageBucket: string;
  day: string;
  search: string;
}

export const DEFAULT_FILTERS: FilterState = {
  borough: 'ALL',
  problem: 'ALL',
  agency: 'ALL',
  status: 'ALL',
  ageBucket: 'ALL',
  day: 'ALL',
  search: '',
};

export type DashboardTab = 'brief' | 'viz' | 'compare' | 'anomalies';
export type ChartView = 'boroughs' | 'timeline' | 'heatmap' | 'problems';
export type BoroughNormMode = 'absolute' | 'per100k' | 'perSqMi';
export type ThemePreference = 'system' | 'light' | 'dark';
export type DensityMode = 'comfortable' | 'compact';

export interface DatasetMeta {
  fileName: string;
  rowCount: number;
  snapshotTs: number;
  minTs: number;
  maxTs: number;
  dayCount: number;
  isSample: boolean;
  warnings: string[];
}

export interface KpiSummary {
  total: number;
  openCount: number;
  inProgressCount: number;
  closedCount: number;
  openRatePct: number;
  overdue48Count: number;
  avgCloseHours: number | null;
  medianCloseHours: number | null;
  latestDayCount: number;
  prevDayCount: number;
  dayOverDayPct: number | null;
  oldestOpen: ServiceRequest | null;
  dailyCounts: { dayKey: string; count: number }[];
}

export interface BoroughStat {
  borough: string;
  total: number;
  openCount: number;
  overdue48Count: number;
  medianOpenAgeHours: number | null;
  per100k: number;
  perSqMi: number;
  population: number;
  areaSqMi: number;
}

export interface TimelinePoint {
  dayKey: string;
  label: string;
  total: number;
  open: number;
  closed: number;
}

export interface HeatmapCell {
  borough: string;
  problem: string;
  openCount: number;
  totalCount: number;
  medianAgeHours: number;
  maxAgeHours: number;
  sampleKeys: string[];
}

export interface AnomalyItem {
  id: string;
  borough: string;
  problem: string;
  latestDay: string;
  latestCount: number;
  baselineMean: number;
  baselineStd: number;
  pctChange: number;
  zScore: number;
  severity: 'high' | 'medium';
  sampleKeys: string[];
}

export interface MorningInsight {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  actionLabel: string;
  filterPatch: Partial<FilterState>;
  targetChart?: ChartView;
  traceKeys: string[];
}

export interface ExtractDiff {
  newRequests: ServiceRequest[];
  closedRequests: ServiceRequest[];
  agedRequests: ServiceRequest[];
  reopenedRequests: ServiceRequest[];
}

export interface CopilotAction {
  type: 'applyFilter' | 'clearFilters' | 'navigateToTab' | 'exportCSV' | 'inspectRequest';
  payload: Record<string, string>;
}
