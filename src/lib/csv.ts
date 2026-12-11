import { parse311Date, toDayKey } from './dates';
import type { DatasetMeta, ServiceRequest } from '../types/requests';

export class CsvValidationError extends Error {
  missingColumns: string[];
  detectedHeaders: string[];

  constructor(message: string, missingColumns: string[], detectedHeaders: string[]) {
    super(message);
    this.name = 'CsvValidationError';
    this.missingColumns = missingColumns;
    this.detectedHeaders = detectedHeaders;
  }
}

export interface ParsedDataset {
  requests: ServiceRequest[];
  meta: DatasetMeta;
}

const MAX_ROWS = 500_000;

/**
 * Streaming-safe RFC 4180 CSV parser that handles quoted fields, escaped quotes (""),
 * embedded newlines inside quotes, and CR/LF line endings.
 */
function parseCsvRows(text: string): string[][] {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (clean[i + 1] === '\n') i++;
        row.push(field);
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
        field = '';
        if (rows.length > MAX_ROWS + 1) break;
      } else if (ch === '\n') {
        row.push(field);
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
        field = '';
        if (rows.length > MAX_ROWS + 1) break;
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
  }
  return rows;
}

function normalizeHeaderMap(headers: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  headers.forEach((h, idx) => {
    map[h.trim().toLowerCase()] = idx;
  });
  return map;
}

function findCol(map: Record<string, number>, aliases: string[]): number {
  for (const a of aliases) {
    const idx = map[a.toLowerCase()];
    if (idx !== undefined) return idx;
  }
  return -1;
}

export function parse311Csv(
  text: string,
  fileName: string,
  isSample = false
): ParsedDataset {
  const rawRows = parseCsvRows(text);
  if (rawRows.length < 2) {
    throw new CsvValidationError(
      'CSV file appears empty or lacks data rows.',
      ['Unique Key', 'Created Date', 'Agency', 'Problem', 'Borough', 'Status'],
      rawRows[0] || []
    );
  }

  const headers = rawRows[0].map((h) => h.trim());
  const hMap = normalizeHeaderMap(headers);

  const idxKey = findCol(hMap, ['Unique Key', 'unique_key', 'Request ID', 'ID']);
  const idxCreated = findCol(hMap, ['Created Date', 'created_date', 'Created']);
  const idxClosed = findCol(hMap, ['Closed Date', 'closed_date', 'Closed']);
  const idxAgency = findCol(hMap, ['Agency', 'agency']);
  const idxAgencyName = findCol(hMap, ['Agency Name', 'agency_name']);
  const idxProblem = findCol(hMap, ['Problem', 'Complaint Type', 'complaint_type', 'problem']);
  const idxDetail = findCol(hMap, ['Problem Detail', 'Descriptor', 'descriptor', 'problem_detail']);
  const idxBorough = findCol(hMap, ['Borough', 'borough']);
  const idxAddress = findCol(hMap, ['Incident Address', 'incident_address', 'Address']);
  const idxStreet = findCol(hMap, ['Street Name', 'street_name']);
  const idxCross = findCol(hMap, ['Cross Street 1', 'cross_street_1']);
  const idxStatus = findCol(hMap, ['Status', 'status']);
  const idxCB = findCol(hMap, ['Community Board', 'community_board']);
  const idxLat = findCol(hMap, ['Latitude', 'latitude']);
  const idxLng = findCol(hMap, ['Longitude', 'longitude']);

  const missing: string[] = [];
  if (idxKey === -1) missing.push('Unique Key');
  if (idxCreated === -1) missing.push('Created Date');
  if (idxClosed === -1) missing.push('Closed Date');
  if (idxAgency === -1) missing.push('Agency');
  if (idxProblem === -1) missing.push('Problem (or Complaint Type)');
  if (idxBorough === -1) missing.push('Borough');
  if (idxStatus === -1) missing.push('Status');

  if (missing.length > 0) {
    throw new CsvValidationError(
      `Missing required 311 columns: ${missing.join(', ')}`,
      missing,
      headers
    );
  }

  const warnings: string[] = [];
  if (rawRows.length - 1 > MAX_ROWS) {
    warnings.push(`Extract truncated at ${MAX_ROWS.toLocaleString()} rows.`);
  }

  let invalidDateRows = 0;
  let minTs = Number.POSITIVE_INFINITY;
  let maxTs = Number.NEGATIVE_INFINITY;

  interface TempRow {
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
  }

  const tempRows: TempRow[] = [];
  const limit = Math.min(rawRows.length, MAX_ROWS + 1);

  for (let i = 1; i < limit; i++) {
    const r = rawRows[i];
    const key = (r[idxKey] || '').trim();
    const createdStr = (r[idxCreated] || '').trim();
    if (!key || !createdStr) continue;

    const createdTs = parse311Date(createdStr);
    if (createdTs === null) {
      invalidDateRows++;
      continue;
    }

    const closedStr = (r[idxClosed] || '').trim();
    const closedTs = closedStr ? parse311Date(closedStr) : null;

    if (createdTs < minTs) minTs = createdTs;
    if (createdTs > maxTs) maxTs = createdTs;
    if (closedTs !== null && closedTs > maxTs) maxTs = closedTs;

    const rawBorough = (r[idxBorough] || 'Unspecified').trim().toUpperCase() || 'UNSPECIFIED';
    const rawStatus = (r[idxStatus] || 'Open').trim();

    const latVal = idxLat !== -1 && r[idxLat] ? parseFloat(r[idxLat]) : undefined;
    const lngVal = idxLng !== -1 && r[idxLng] ? parseFloat(r[idxLng]) : undefined;

    tempRows.push({
      uniqueKey: key,
      createdDate: createdStr,
      createdTs,
      closedDate: closedStr,
      closedTs,
      agency: (r[idxAgency] || 'UNKNOWN').trim().toUpperCase(),
      agencyName: idxAgencyName !== -1 ? (r[idxAgencyName] || '').trim() : '',
      problem: (r[idxProblem] || 'Unspecified').trim(),
      problemDetail: idxDetail !== -1 ? (r[idxDetail] || '').trim() : '',
      borough: rawBorough,
      incidentAddress: idxAddress !== -1 ? (r[idxAddress] || '').trim() : '',
      streetName: idxStreet !== -1 ? (r[idxStreet] || '').trim() : '',
      crossStreet1: idxCross !== -1 ? (r[idxCross] || '').trim() : '',
      status: rawStatus,
      communityBoard: idxCB !== -1 ? (r[idxCB] || '').trim() : '',
      latitude: latVal !== undefined && !Number.isNaN(latVal) ? latVal : undefined,
      longitude: lngVal !== undefined && !Number.isNaN(lngVal) ? lngVal : undefined,
    });
  }

  if (tempRows.length === 0) {
    throw new CsvValidationError(
      'No valid service-request rows with parseable Created Date values were found.',
      [],
      headers
    );
  }

  if (invalidDateRows > 0) {
    warnings.push(`Skipped ${invalidDateRows.toLocaleString()} rows with unparseable Created Date.`);
  }

  // Use max timestamp observed in the extract as the snapshot reference time
  const snapshotTs = maxTs;
  const daySet = new Set<string>();

  const requests: ServiceRequest[] = tempRows.map((tr) => {
    const statusLower = tr.status.toLowerCase();
    const isOpen = statusLower !== 'closed';
    const ageMs = isOpen
      ? Math.max(0, snapshotTs - tr.createdTs)
      : tr.closedTs !== null
      ? Math.max(0, tr.closedTs - tr.createdTs)
      : 0;
    const ageHours = ageMs / 3_600_000;
    const dayKey = toDayKey(tr.createdTs);
    daySet.add(dayKey);

    return {
      ...tr,
      ageHours,
      isOpen,
      isOverdue48: isOpen && ageHours > 48,
      dayKey,
    };
  });

  return {
    requests,
    meta: {
      fileName,
      rowCount: requests.length,
      snapshotTs,
      minTs,
      maxTs,
      dayCount: daySet.size,
      isSample,
      warnings,
    },
  };
}

export function exportRequestsToCsv(rows: ServiceRequest[], filename: string): void {
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const header = [
    'Unique Key',
    'Created Date',
    'Closed Date',
    'Agency',
    'Problem',
    'Problem Detail',
    'Borough',
    'Incident Address',
    'Street Name',
    'Status',
    'Age Hours',
  ].join(',');

  const lines = rows.map((r) =>
    [
      r.uniqueKey,
      r.createdDate,
      r.closedDate,
      r.agency,
      r.problem,
      r.problemDetail,
      r.borough,
      r.incidentAddress,
      r.streetName,
      r.status,
      r.ageHours.toFixed(1),
    ]
      .map(esc)
      .join(',')
  );

  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
