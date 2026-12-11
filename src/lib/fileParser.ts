import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { classifyComplaint } from './classifier';
import { parse311Date, toDayKey } from './dates';
import type {
  ColumnMapping,
  NormalizedStatus,
  ProcessingReport,
  ServiceRecord,
} from '../types/dataset';

export interface RawLoadedTable {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'excel' | 'sample';
  headers: string[];
  rows: Record<string, string>[];
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const normMap = new Map<string, string>();
  for (const h of headers) {
    const n = normalizeHeader(h);
    if (n && !normMap.has(n)) normMap.set(n, h);
  }

  const used = new Set<string>();
  const fields: { key: keyof ColumnMapping; candidates: string[] }[] = [
    { key: 'uniqueId', candidates: ['unique key', 'unique id', 'complaint id', 'request id', 'sr number', 'case id', 'record id', 'id'] },
    { key: 'createdDate', candidates: ['created date', 'date created', 'created at', 'opened date', 'date opened', 'open date', 'creation date', 'created time', 'created', 'timestamp'] },
    { key: 'closedDate', candidates: ['closed date', 'date closed', 'resolved date', 'date resolved', 'closed at', 'completion date', 'resolution date', 'closed'] },
    { key: 'complaintType', candidates: ['problem', 'complaint type', 'problem type', 'issue type', 'service type', 'request type', 'complaint', 'category'] },
    { key: 'descriptor', candidates: ['problem detail', 'descriptor', 'description', 'details', 'complaint detail', 'notes'] },
    { key: 'borough', candidates: ['borough', 'borough name', 'boro', 'county', 'district', 'city borough'] },
    { key: 'status', candidates: ['status', 'request status', 'case status', 'current status', 'state'] },
    { key: 'agency', candidates: ['agency', 'department', 'dept', 'agency name'] },
  ];

  const result: ColumnMapping = {
    uniqueId: null,
    createdDate: null,
    closedDate: null,
    complaintType: null,
    descriptor: null,
    borough: null,
    status: null,
    agency: null,
  };

  // Pass 1: exact normalized header matches take highest priority
  for (const field of fields) {
    for (const c of field.candidates) {
      const exact = normMap.get(c);
      if (exact && !used.has(exact)) {
        result[field.key] = exact;
        used.add(exact);
        break;
      }
    }
  }

  // Pass 2: word-boundary / phrase substring matches across remaining unused columns
  for (const field of fields) {
    if (result[field.key]) continue;
    for (const [norm, orig] of normMap.entries()) {
      if (used.has(orig)) continue;
      const matched = field.candidates.some((c) => {
        if (c.length <= 3) {
          return new RegExp(`\\b${c}\\b`).test(norm);
        }
        return norm.includes(c);
      });
      if (matched) {
        result[field.key] = orig;
        used.add(orig);
        break;
      }
    }
  }

  return result;
}

export async function readUploadedFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<RawLoadedTable> {
  const name = file.name;
  const lower = name.toLowerCase();
  onProgress?.(15);

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    onProgress?.(55);
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Excel workbook contains no sheets.');
    }
    const ws = wb.Sheets[firstSheetName];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: '',
      raw: false,
    });
    onProgress?.(85);
    if (jsonRows.length === 0) {
      throw new Error('Excel sheet contains no rows.');
    }
    const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    const headers = Object.keys(jsonRows[0]).filter((h) => !UNSAFE_KEYS.has(h));
    const rows = jsonRows.map((obj) => {
      const out: Record<string, string> = {};
      for (const h of headers) {
        out[h] = String(obj[h] ?? '').trim();
      }
      return out;
    });
    onProgress?.(100);
    return {
      fileName: name,
      fileSizeBytes: file.size,
      fileType: 'excel',
      headers,
      rows,
    };
  }

  // CSV via PapaParse
  const text = await file.text();
  onProgress?.(45);
  return parseCsvTextToRawTable(text, name, file.size, 'csv', onProgress);
}

export function parseCsvTextToRawTable(
  text: string,
  fileName: string,
  fileSizeBytes: number,
  fileType: 'csv' | 'sample',
  onProgress?: (pct: number) => void
): Promise<RawLoadedTable> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
      complete: (results) => {
        onProgress?.(100);
        const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
        const headers = (results.meta.fields || []).filter(
          (h) => h.length > 0 && !UNSAFE_KEYS.has(h)
        );
        if (headers.length === 0 || results.data.length === 0) {
          reject(new Error('CSV file contains no readable headers or data rows.'));
          return;
        }
        const rows = results.data.map((r) => {
          const out: Record<string, string> = {};
          for (const h of headers) {
            out[h] = String(r[h] ?? '').trim();
          }
          return out;
        });
        resolve({
          fileName,
          fileSizeBytes,
          fileType,
          headers,
          rows,
        });
      },
      error: (err: Error) => {
        reject(new Error(`CSV parse failed: ${err.message}`));
      },
    });
  });
}

const CLOSED_TERMS = new Set(['closed', 'resolved', 'completed', 'done']);
const OPEN_TERMS = new Set([
  'open',
  'in progress',
  'pending',
  'assigned',
  'started',
  'escalated',
  'reopened',
  'new',
  'active',
  'under review',
]);

export function normalizeStatusValue(raw: string): NormalizedStatus {
  const clean = raw.trim().toLowerCase();
  if (!clean) return 'unknown';
  if (CLOSED_TERMS.has(clean)) return 'closed';
  if (OPEN_TERMS.has(clean)) return 'open';
  return 'unknown';
}

const KNOWN_NYC_BOROUGHS = new Set([
  'BROOKLYN',
  'QUEENS',
  'MANHATTAN',
  'BRONX',
  'STATEN ISLAND',
]);

function normalizeBorough(raw: string): { borough: string; isMissing: boolean } {
  const clean = raw.trim().toUpperCase();
  if (!clean || clean === 'UNSPECIFIED' || clean === 'UNKNOWN' || clean === 'N/A' || clean === 'NA' || clean === 'NONE') {
    return { borough: 'Missing / Unspecified', isMissing: true };
  }
  if (clean === 'BK' || clean === 'KINGS') return { borough: 'BROOKLYN', isMissing: false };
  if (clean === 'MN' || clean === 'NEW YORK') return { borough: 'MANHATTAN', isMissing: false };
  if (clean === 'BX') return { borough: 'BRONX', isMissing: false };
  if (clean === 'QN' || clean === 'QNS') return { borough: 'QUEENS', isMissing: false };
  if (clean === 'SI' || clean === 'RICHMOND') return { borough: 'STATEN ISLAND', isMissing: false };
  if (KNOWN_NYC_BOROUGHS.has(clean)) return { borough: clean, isMissing: false };
  return { borough: clean, isMissing: false };
}

export function processRawDataset(
  table: RawLoadedTable,
  mapping: ColumnMapping
): { records: ServiceRecord[]; report: ProcessingReport } {
  const seenIds = new Set<string>();
  const records: ServiceRecord[] = [];
  let rejectedEmptyRows = 0;
  let duplicateIdsSkipped = 0;
  let missingBoroughCount = 0;
  let unknownStatusCount = 0;
  let invalidCreatedDateCount = 0;

  let blankMappedIdCount = 0;

  let minCreatedTs: number | null = null;
  let maxCreatedTs: number | null = null;
  const daySet = new Set<string>();
  const statusMap = new Map<string, { normalized: NormalizedStatus; count: number }>();

  const hasTypeCol = Boolean(mapping.complaintType);
  const hasDescCol = Boolean(mapping.descriptor);

  table.rows.forEach((rawRow, idx) => {
    const allBlank = Object.values(rawRow).every((v) => !v || v.trim() === '');
    if (allBlank) {
      rejectedEmptyRows++;
      return;
    }

    const rawId = mapping.uniqueId ? (rawRow[mapping.uniqueId] || '').trim() : '';
    const hasReliableId = rawId.length > 0;
    if (mapping.uniqueId && !hasReliableId) {
      blankMappedIdCount++;
    }
    if (hasReliableId) {
      if (seenIds.has(rawId)) {
        duplicateIdsSkipped++;
        return;
      }
      seenIds.add(rawId);
    }

    const uniqueId = hasReliableId ? rawId : `UNMAPPED-ROW-${idx + 1}`;
    const createdDateRaw = mapping.createdDate ? (rawRow[mapping.createdDate] || '').trim() : '';
    const createdTs = createdDateRaw ? parse311Date(createdDateRaw) : null;
    if (mapping.createdDate && createdTs === null) {
      invalidCreatedDateCount++;
    }
    const dayKey = createdTs !== null ? toDayKey(createdTs) : null;
    if (createdTs !== null) {
      if (minCreatedTs === null || createdTs < minCreatedTs) minCreatedTs = createdTs;
      if (maxCreatedTs === null || createdTs > maxCreatedTs) maxCreatedTs = createdTs;
      if (dayKey) daySet.add(dayKey);
    }

    const closedDateRaw = mapping.closedDate ? (rawRow[mapping.closedDate] || '').trim() : '';
    const closedTs = closedDateRaw ? parse311Date(closedDateRaw) : null;

    const boroughRaw = mapping.borough ? (rawRow[mapping.borough] || '').trim() : '';
    const { borough, isMissing: isBoroughMissing } = mapping.borough
      ? normalizeBorough(boroughRaw)
      : { borough: 'Missing / Unspecified', isMissing: true };
    if (isBoroughMissing) missingBoroughCount++;

    const statusRaw = mapping.status ? (rawRow[mapping.status] || '').trim() : '';
    const statusGroup = mapping.status ? normalizeStatusValue(statusRaw) : 'unknown';
    if (statusGroup === 'unknown') unknownStatusCount++;

    const statusLabel = statusRaw || '(Blank Status)';
    const stEntry = statusMap.get(statusLabel) || { normalized: statusGroup, count: 0 };
    stEntry.count++;
    statusMap.set(statusLabel, stEntry);

    const complaintTypeRaw = mapping.complaintType ? (rawRow[mapping.complaintType] || '').trim() : '';
    const descriptorRaw = mapping.descriptor ? (rawRow[mapping.descriptor] || '').trim() : '';
    const classified = classifyComplaint(complaintTypeRaw, descriptorRaw, hasTypeCol, hasDescCol);

    const agency = mapping.agency ? (rawRow[mapping.agency] || '').trim() || 'Unspecified' : 'Unavailable';

    records.push({
      rowIndex: idx + 1,
      uniqueId,
      hasReliableId,
      createdDateRaw,
      createdTs,
      dayKey,
      closedDateRaw,
      closedTs,
      boroughRaw,
      borough,
      isBoroughMissing,
      complaintTypeRaw,
      descriptorRaw,
      category: classified.category,
      classificationMethod: classified.method,
      classificationConfidence: classified.confidence,
      classificationRule: classified.rule,
      agency,
      statusRaw: statusLabel,
      statusGroup,
      rawRecord: rawRow,
    });
  });

  const warnings: string[] = [];
  if (blankMappedIdCount > 0) {
    warnings.push(
      `${blankMappedIdCount.toLocaleString()} record(s) have blank Unique ID values; fallback row identifiers were assigned and duplicate detection skipped for those rows.`
    );
  }
  if (duplicateIdsSkipped > 0) {
    warnings.push(
      `Deduplicated ${duplicateIdsSkipped.toLocaleString()} duplicate record(s) sharing an identical Unique ID so totals are not inflated.`
    );
  }
  if (missingBoroughCount > 0) {
    warnings.push(
      `${missingBoroughCount.toLocaleString()} record(s) have missing or unspecified borough values and are grouped separately as "Missing / Unspecified".`
    );
  }
  if (unknownStatusCount > 0) {
    warnings.push(
      `${unknownStatusCount.toLocaleString()} record(s) have unknown or unrecognized status values; they are excluded from Open % denominators.`
    );
  }
  if (invalidCreatedDateCount > 0) {
    warnings.push(
      `${invalidCreatedDateCount.toLocaleString()} record(s) have missing or unparseable Created Date values and are preserved in counts but excluded from age calculations.`
    );
  }

  const featureReasons: string[] = [];
  const boroughComparison = Boolean(mapping.borough);
  const agingAnalysis = Boolean(mapping.createdDate && mapping.status);
  const classification = Boolean(mapping.complaintType || mapping.descriptor);
  const deduplication = Boolean(mapping.uniqueId);

  if (!boroughComparison) {
    featureReasons.push('Fair Borough Comparison requires a Borough column.');
  }
  if (!agingAnalysis) {
    featureReasons.push('Aging Request Analysis requires both Created Date and Status columns.');
  }
  if (!classification) {
    featureReasons.push('Complaint Classification requires a Complaint Type or Descriptor column.');
  }
  if (!deduplication) {
    featureReasons.push('Unique ID column is unmapped; duplicate-row detection is disabled.');
  }

  return {
    records,
    report: {
      fileName: table.fileName,
      fileSizeBytes: table.fileSizeBytes,
      fileType: table.fileType,
      totalRawRows: table.rows.length,
      validRecords: records.length,
      rejectedEmptyRows,
      duplicateIdsSkipped,
      missingBoroughCount,
      unknownStatusCount,
      invalidCreatedDateCount,
      distinctStatusValues: Array.from(statusMap.entries())
        .map(([statusRaw, v]) => ({ statusRaw, ...v }))
        .sort((a, b) => b.count - a.count),
      warnings,
      featureAvailability: {
        boroughComparison,
        agingAnalysis,
        classification,
        deduplication,
        reasons: featureReasons,
      },
      minCreatedTs,
      maxCreatedTs,
      distinctDays: Array.from(daySet).sort(),
    },
  };
}

export function exportRecordsToCsv(records: ServiceRecord[], filename: string): void {
  if (records.length === 0) return;
  const rawKeys = Object.keys(records[0].rawRecord);
  const headers = [...rawKeys];
  if (!headers.includes('Normalized_Category')) headers.push('Normalized_Category');
  if (!headers.includes('Normalized_Status')) headers.push('Normalized_Status');

  const rows = records.map((r) => {
    const out: Record<string, string> = { ...r.rawRecord };
    out['Normalized_Category'] = r.category;
    out['Normalized_Status'] = r.statusGroup;
    return out;
  });

  const csv = Papa.unparse({ fields: headers, data: rows.map((row) => headers.map((h) => row[h] ?? '')) });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
