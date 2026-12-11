export type PageId =
  | 'welcome'
  | 'upload'
  | 'validation'
  | 'dashboard'
  | 'boroughs'
  | 'classification'
  | 'aging'
  | 'evidence'
  | 'priority'
  | 'handoff';

export interface ColumnMapping {
  uniqueId: string | null;
  createdDate: string | null;
  closedDate: string | null;
  complaintType: string | null;
  descriptor: string | null;
  borough: string | null;
  status: string | null;
  agency: string | null;
}

export type BroadCategory =
  | 'Sanitation and Garbage'
  | 'Water and Plumbing'
  | 'Road and Infrastructure'
  | 'Noise Complaints'
  | 'Streetlight and Electrical'
  | 'Public Safety'
  | 'Environmental Issues'
  | 'Housing and Building Issues'
  | 'Parking and Traffic'
  | 'Other / Unclassified'
  | 'Needs Review'
  | 'Unavailable';

export type NormalizedStatus = 'open' | 'closed' | 'unknown';

export type AgeBucket =
  | '0-2 days'
  | '3-7 days'
  | '8-14 days'
  | '15-30 days'
  | 'More than 30 days';

export interface ServiceRecord {
  rowIndex: number;
  uniqueId: string;
  hasReliableId: boolean;
  createdDateRaw: string;
  createdTs: number | null;
  dayKey: string | null;
  closedDateRaw: string;
  closedTs: number | null;
  boroughRaw: string;
  borough: string;
  isBoroughMissing: boolean;
  complaintTypeRaw: string;
  descriptorRaw: string;
  category: BroadCategory;
  classificationMethod: 'type-mapping' | 'keyword-rule' | 'unclassified' | 'unavailable';
  classificationConfidence: 'high' | 'medium' | 'low';
  classificationRule: string;
  agency: string;
  statusRaw: string;
  statusGroup: NormalizedStatus;
  rawRecord: Record<string, string>;
}

export interface StatusValueBreakdown {
  statusRaw: string;
  normalized: NormalizedStatus;
  count: number;
}

export interface FeatureAvailability {
  boroughComparison: boolean;
  agingAnalysis: boolean;
  classification: boolean;
  deduplication: boolean;
  reasons: string[];
}

export interface ProcessingReport {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'excel' | 'sample';
  totalRawRows: number;
  validRecords: number;
  rejectedEmptyRows: number;
  duplicateIdsSkipped: number;
  missingBoroughCount: number;
  unknownStatusCount: number;
  invalidCreatedDateCount: number;
  distinctStatusValues: StatusValueBreakdown[];
  warnings: string[];
  featureAvailability: FeatureAvailability;
  minCreatedTs: number | null;
  maxCreatedTs: number | null;
  distinctDays: string[];
}

export interface GlobalFilterState {
  borough: string;
  category: string;
  statusGroup: string; // 'ALL' | 'open' | 'closed' | 'unknown'
  dateFrom: string;
  dateTo: string;
  rawComplaintType: string;
  search: string;
}

export const DEFAULT_FILTERS: GlobalFilterState = {
  borough: 'ALL',
  category: 'ALL',
  statusGroup: 'ALL',
  dateFrom: '',
  dateTo: '',
  rawComplaintType: 'ALL',
  search: '',
};

export interface BoroughComparisonRow {
  borough: string;
  totalRequests: number;
  sharePct: number;
  openCount: number;
  closedCount: number;
  unknownCount: number;
  knownStatusCount: number;
  openPct: number | null;
  oldestOpenAgeDays: number | null;
  oldestOpenId: string | null;
  oldestOpenRecord: ServiceRecord | null;
}

export interface CategorySummaryRow {
  category: BroadCategory;
  total: number;
  sharePct: number;
  openCount: number;
  closedCount: number;
  unknownCount: number;
  openPct: number | null;
  byBorough: Record<string, number>;
}

export interface ClassificationMappingInspection {
  originalType: string;
  broadCategory: BroadCategory;
  method: 'type-mapping' | 'keyword-rule' | 'unclassified' | 'unavailable';
  confidence: 'high' | 'medium' | 'low';
  rule: string;
  count: number;
}

export interface AgedRecordItem {
  record: ServiceRecord;
  ageDays: number;
  ageBucket: AgeBucket;
}

export interface PriorityRecommendation {
  id: string;
  ruleLabel: string;
  title: string;
  explanation: string;
  supportingCount: number;
  sampleIds: string[];
  filterPatch: Partial<GlobalFilterState>;
}
