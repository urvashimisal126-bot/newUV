import { jsPDF } from 'jspdf';
import { formatSnapshotDateTime } from './dates';
import type {
  AgeBucket,
  AgedRecordItem,
  BoroughComparisonRow,
  BroadCategory,
  CategorySummaryRow,
  GlobalFilterState,
  PriorityRecommendation,
  ProcessingReport,
  ServiceRecord,
} from '../types/dataset';

export function formatBoroughLabel(b: string): string {
  if (b === 'Missing / Unspecified') return b;
  return b
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function filterServiceRecords(
  records: ServiceRecord[],
  filters: GlobalFilterState
): ServiceRecord[] {
  const q = filters.search.trim().toLowerCase();
  return records.filter((r) => {
    if (filters.borough !== 'ALL' && r.borough !== filters.borough) return false;
    if (filters.category !== 'ALL' && r.category !== filters.category) return false;
    if (filters.statusGroup !== 'ALL' && r.statusGroup !== filters.statusGroup) return false;
    if (filters.rawComplaintType !== 'ALL' && r.complaintTypeRaw !== filters.rawComplaintType) {
      return false;
    }
    if (filters.dateFrom && (!r.dayKey || r.dayKey < filters.dateFrom)) return false;
    if (filters.dateTo && (!r.dayKey || r.dayKey > filters.dateTo)) return false;

    if (q) {
      const hit =
        r.uniqueId.toLowerCase().includes(q) ||
        r.borough.toLowerCase().includes(q) ||
        r.complaintTypeRaw.toLowerCase().includes(q) ||
        r.descriptorRaw.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.agency.toLowerCase().includes(q) ||
        r.statusRaw.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}

export function getAgeBucket(ageDays: number): AgeBucket {
  if (ageDays <= 2) return '0-2 days';
  if (ageDays <= 7) return '3-7 days';
  if (ageDays <= 14) return '8-14 days';
  if (ageDays <= 30) return '15-30 days';
  return 'More than 30 days';
}

export function computeAgedRecords(
  records: ServiceRecord[],
  refTs: number | null
): AgedRecordItem[] {
  if (refTs === null) return [];
  const items: AgedRecordItem[] = [];
  for (const r of records) {
    if (r.statusGroup !== 'open' || r.createdTs === null || r.createdTs > refTs) continue;
    const diffDays = (refTs - r.createdTs) / 86_400_000;
    items.push({
      record: r,
      ageDays: diffDays,
      ageBucket: getAgeBucket(diffDays),
    });
  }
  return items.sort((a, b) => b.ageDays - a.ageDays);
}

export function computeBoroughComparison(
  records: ServiceRecord[],
  refTs: number | null
): BoroughComparisonRow[] {
  const totalValid = records.length;
  const map = new Map<
    string,
    {
      total: number;
      open: number;
      closed: number;
      unknown: number;
      oldestOpen: ServiceRecord | null;
      oldestAgeDays: number | null;
    }
  >();

  for (const r of records) {
    const entry = map.get(r.borough) || {
      total: 0,
      open: 0,
      closed: 0,
      unknown: 0,
      oldestOpen: null,
      oldestAgeDays: null,
    };
    entry.total++;
    if (r.statusGroup === 'open') {
      entry.open++;
      if (refTs !== null && r.createdTs !== null && r.createdTs <= refTs) {
        const ageDays = (refTs - r.createdTs) / 86_400_000;
        if (entry.oldestAgeDays === null || ageDays > entry.oldestAgeDays) {
          entry.oldestAgeDays = ageDays;
          entry.oldestOpen = r;
        }
      }
    } else if (r.statusGroup === 'closed') {
      entry.closed++;
    } else {
      entry.unknown++;
    }
    map.set(r.borough, entry);
  }

  return Array.from(map.entries())
    .map(([borough, s]) => {
      const known = s.open + s.closed;
      return {
        borough,
        totalRequests: s.total,
        sharePct: totalValid > 0 ? (s.total / totalValid) * 100 : 0,
        openCount: s.open,
        closedCount: s.closed,
        unknownCount: s.unknown,
        knownStatusCount: known,
        openPct: known > 0 ? (s.open / known) * 100 : null,
        oldestOpenAgeDays: s.oldestAgeDays,
        oldestOpenId: s.oldestOpen?.uniqueId || null,
        oldestOpenRecord: s.oldestOpen,
      };
    })
    .sort((a, b) => b.totalRequests - a.totalRequests);
}

export function generateBoroughComparisonNarrative(
  rows: BoroughComparisonRow[],
  totalValid: number,
  language: 'en' | 'hinglish' = 'en'
): string {
  const validBoroughs = rows.filter((r) => r.borough !== 'Missing / Unspecified');
  if (validBoroughs.length === 0) {
    return language === 'hinglish'
      ? 'Is selection mein koi named borough uplabdh nahi hai.'
      : 'No named boroughs are available in the active selection.';
  }

  const byTotal = [...validBoroughs].sort((a, b) => b.totalRequests - a.totalRequests);
  const byOpenCount = [...validBoroughs].sort((a, b) => b.openCount - a.openCount);
  const byOpenPct = [...validBoroughs]
    .filter((r) => r.openPct !== null && r.knownStatusCount >= 10)
    .sort((a, b) => (b.openPct || 0) - (a.openPct || 0));
  const byOldest = [...validBoroughs]
    .filter((r) => r.oldestOpenAgeDays !== null)
    .sort((a, b) => (b.oldestOpenAgeDays || 0) - (a.oldestOpenAgeDays || 0));

  const parts: string[] = [];
  const topVol = byTotal[0];
  const topOpenPct = byOpenPct[0];
  const oldest = byOldest[0];

  if (language === 'hinglish') {
    parts.push(
      `Is sample (${totalValid.toLocaleString()} records) mein sabse zyada requests ${formatBoroughLabel(
        topVol.borough
      )} se aayi hain (${topVol.totalRequests.toLocaleString()}, jo sample ka ${topVol.sharePct.toFixed(
        1
      )}% hai).`
    );

    if (topOpenPct && topOpenPct.openPct !== null) {
      parts.push(
        `Lekin known statuses mein sabse zyada open requests ka percentage ${formatBoroughLabel(
          topOpenPct.borough
        )} mein hai (${topOpenPct.openPct.toFixed(
          1
        )}%, ${topOpenPct.knownStatusCount.toLocaleString()} mein se ${topOpenPct.openCount.toLocaleString()} open)${
          byOpenCount[0].borough !== topOpenPct.borough
            ? `, jabki sabse zyada total open count ${formatBoroughLabel(
                byOpenCount[0].borough
              )} mein hai (${byOpenCount[0].openCount.toLocaleString()}).`
            : '.'
        }`
      );
    }

    if (oldest && oldest.oldestOpenAgeDays !== null) {
      parts.push(
        `Sample mein sabse purani pending request ${formatBoroughLabel(oldest.borough)} mein hai (#${
          oldest.oldestOpenId
        }, reference date se ${oldest.oldestOpenAgeDays.toFixed(
          1
        )} din purani). Kyunki yeh ek sampled extract hai aur ismein population data shamil nahi hai, yeh figures per-capita resident rate ke bajaye sampled reporting behavior dikhate hain.`
      );
    }

    return parts.join(' ');
  }

  parts.push(
    `In this sample (${totalValid.toLocaleString()} records), ${formatBoroughLabel(
      topVol.borough
    )} accounts for the highest sampled request count (${topVol.totalRequests.toLocaleString()}, ${topVol.sharePct.toFixed(
      1
    )}% of sample).`
  );

  if (topOpenPct && topOpenPct.openPct !== null) {
    parts.push(
      `However, ${formatBoroughLabel(topOpenPct.borough)} has the highest proportion of open requests among known statuses (${topOpenPct.openPct.toFixed(
        1
      )}%, ${topOpenPct.openCount.toLocaleString()} open of ${topOpenPct.knownStatusCount.toLocaleString()} known)${
        byOpenCount[0].borough !== topOpenPct.borough
          ? `, whereas ${formatBoroughLabel(byOpenCount[0].borough)} holds the largest absolute open count (${byOpenCount[0].openCount.toLocaleString()}).`
          : '.'
      }`
    );
  }

  if (oldest && oldest.oldestOpenAgeDays !== null) {
    parts.push(
      `The oldest unresolved record in the sample is in ${formatBoroughLabel(oldest.borough)} (#${
        oldest.oldestOpenId
      }, ${oldest.oldestOpenAgeDays.toFixed(
        1
      )} days prior to the reference date). Because this extract is a sampled multi-date slice without population denominators, these figures reflect sampled reporting behavior rather than per-capita resident rates.`
    );
  }

  return parts.join(' ');
}

export function computeCategorySummary(records: ServiceRecord[]): CategorySummaryRow[] {
  const total = records.length;
  const map = new Map<
    BroadCategory,
    { total: number; open: number; closed: number; unknown: number; byBorough: Record<string, number> }
  >();

  for (const r of records) {
    const entry = map.get(r.category) || {
      total: 0,
      open: 0,
      closed: 0,
      unknown: 0,
      byBorough: {},
    };
    entry.total++;
    if (r.statusGroup === 'open') entry.open++;
    else if (r.statusGroup === 'closed') entry.closed++;
    else entry.unknown++;
    entry.byBorough[r.borough] = (entry.byBorough[r.borough] || 0) + 1;
    map.set(r.category, entry);
  }

  return Array.from(map.entries())
    .map(([category, s]) => {
      const known = s.open + s.closed;
      return {
        category,
        total: s.total,
        sharePct: total > 0 ? (s.total / total) * 100 : 0,
        openCount: s.open,
        closedCount: s.closed,
        unknownCount: s.unknown,
        openPct: known > 0 ? (s.open / known) * 100 : null,
        byBorough: s.byBorough,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function computePriorityRecommendations(
  records: ServiceRecord[],
  boroughRows: BoroughComparisonRow[],
  categoryRows: CategorySummaryRow[],
  agedRecords: AgedRecordItem[]
): PriorityRecommendation[] {
  const recs: PriorityRecommendation[] = [];
  const validBoroughs = boroughRows.filter((b) => b.borough !== 'Missing / Unspecified');

  // 1. Highest sampled open-request count
  const topOpenCount = [...validBoroughs].sort((a, b) => b.openCount - a.openCount)[0];
  if (topOpenCount && topOpenCount.openCount > 0) {
    const supporting = records.filter(
      (r) => r.borough === topOpenCount.borough && r.statusGroup === 'open'
    );
    recs.push({
      id: 'rec-open-count',
      ruleLabel: 'Rule 1 · Highest Open Count',
      title: `Review open request backlog in ${formatBoroughLabel(topOpenCount.borough)}`,
      explanation: `${formatBoroughLabel(
        topOpenCount.borough
      )} has the highest number of open requests in the selected sample (${topOpenCount.openCount.toLocaleString()} open out of ${topOpenCount.totalRequests.toLocaleString()} sampled). Review its underlying records to identify which complaint categories contribute most.`,
      supportingCount: supporting.length,
      sampleIds: supporting.slice(0, 5).map((r) => r.uniqueId),
      filterPatch: { borough: topOpenCount.borough, statusGroup: 'open' },
    });
  }

  // 2. Highest open-request percentage (known status >= 20)
  const topOpenPct = [...validBoroughs]
    .filter((b) => b.openPct !== null && b.knownStatusCount >= 20)
    .sort((a, b) => (b.openPct || 0) - (a.openPct || 0))[0];
  if (topOpenPct && topOpenPct.openPct !== null) {
    const supporting = records.filter(
      (r) => r.borough === topOpenPct.borough && r.statusGroup === 'open'
    );
    recs.push({
      id: 'rec-open-pct',
      ruleLabel: 'Rule 2 · Highest Open Rate (%)',
      title: `Check unresolved proportion in ${formatBoroughLabel(topOpenPct.borough)}`,
      explanation: `${formatBoroughLabel(
        topOpenPct.borough
      )} shows the highest open-request percentage (${topOpenPct.openPct.toFixed(
        1
      )}%, ${topOpenPct.openCount.toLocaleString()} of ${topOpenPct.knownStatusCount.toLocaleString()} known-status cases). This indicates slower closure within this sample regardless of total intake rank.`,
      supportingCount: supporting.length,
      sampleIds: supporting.slice(0, 5).map((r) => r.uniqueId),
      filterPatch: { borough: topOpenPct.borough, statusGroup: 'open' },
    });
  }

  // 3. Oldest unresolved request
  if (agedRecords.length > 0) {
    const oldest = agedRecords[0];
    const olderThan14 = agedRecords.filter((a) => a.ageDays >= 14);
    recs.push({
      id: 'rec-oldest',
      ruleLabel: 'Rule 3 · Longest Unresolved Age',
      title: `Verify status on oldest open case (#${oldest.record.uniqueId})`,
      explanation: `Request #${oldest.record.uniqueId} (${
        oldest.record.complaintTypeRaw || oldest.record.category
      } in ${formatBoroughLabel(oldest.record.borough)}) was created ${oldest.ageDays.toFixed(
        1
      )} days before the selected analysis date and remains marked "${oldest.record.statusRaw}". ${
        olderThan14.length > 1
          ? `${olderThan14.length.toLocaleString()} total open requests are 14+ days old.`
          : ''
      } Consider reviewing its current desk status.`,
      supportingCount: Math.max(1, olderThan14.length),
      sampleIds: agedRecords.slice(0, 5).map((a) => a.record.uniqueId),
      filterPatch: { statusGroup: 'open', borough: oldest.record.borough },
    });
  }

  // 4. High-volume sampled category
  const topCat = categoryRows.filter(
    (c) => c.category !== 'Other / Unclassified' && c.category !== 'Unavailable'
  )[0];
  if (topCat && topCat.total > 0) {
    const supporting = records.filter((r) => r.category === topCat.category);
    recs.push({
      id: 'rec-top-category',
      ruleLabel: 'Rule 4 · Highest Sampled Category Volume',
      title: `Inspect ${topCat.category} volume concentration`,
      explanation: `${topCat.category} represents ${topCat.sharePct.toFixed(
        1
      )}% of the current view (${topCat.total.toLocaleString()} requests, ${topCat.openCount.toLocaleString()} open). Review whether concentration reflects routine intake or an unresolved category bottleneck.`,
      supportingCount: supporting.length,
      sampleIds: supporting.slice(0, 5).map((r) => r.uniqueId),
      filterPatch: { category: topCat.category },
    });
  }

  // 5. Category with notable cross-borough open-rate disparity
  const disparityCandidates: {
    category: BroadCategory;
    maxBorough: string;
    maxOpenPct: number;
    minBorough: string;
    minOpenPct: number;
    spread: number;
    supporting: ServiceRecord[];
  }[] = [];

  for (const cat of categoryRows) {
    if (cat.total < 30 || cat.category === 'Unavailable') continue;
    const perBorough: { b: string; openPct: number; known: number }[] = [];
    for (const bRow of validBoroughs) {
      const subset = records.filter(
        (r) => r.category === cat.category && r.borough === bRow.borough && r.statusGroup !== 'unknown'
      );
      if (subset.length < 15) continue;
      const openN = subset.filter((r) => r.statusGroup === 'open').length;
      perBorough.push({ b: bRow.borough, openPct: (openN / subset.length) * 100, known: subset.length });
    }
    if (perBorough.length >= 2) {
      perBorough.sort((a, b) => b.openPct - a.openPct);
      const hi = perBorough[0];
      const lo = perBorough[perBorough.length - 1];
      const spread = hi.openPct - lo.openPct;
      if (spread >= 10) {
        disparityCandidates.push({
          category: cat.category,
          maxBorough: hi.b,
          maxOpenPct: hi.openPct,
          minBorough: lo.b,
          minOpenPct: lo.openPct,
          spread,
          supporting: records.filter(
            (r) => r.category === cat.category && r.borough === hi.b && r.statusGroup === 'open'
          ),
        });
      }
    }
  }

  disparityCandidates.sort((a, b) => b.spread - a.spread);
  if (disparityCandidates.length > 0) {
    const d = disparityCandidates[0];
    recs.push({
      id: 'rec-disparity',
      ruleLabel: 'Rule 5 · Cross-Borough Disparity',
      title: `Compare ${d.category} open rates across boroughs`,
      explanation: `Within ${d.category}, ${formatBoroughLabel(d.maxBorough)} has a ${d.maxOpenPct.toFixed(
        1
      )}% open rate vs. ${d.minOpenPct.toFixed(1)}% in ${formatBoroughLabel(
        d.minBorough
      )} (${d.spread.toFixed(1)} percentage-point gap among boroughs with >=15 known-status cases).`,
      supportingCount: d.supporting.length,
      sampleIds: d.supporting.slice(0, 5).map((r) => r.uniqueId),
      filterPatch: { category: d.category, borough: d.maxBorough, statusGroup: 'open' },
    });
  }

  return recs;
}

export function buildShiftHandoffReport(params: {
  report: ProcessingReport;
  records: ServiceRecord[];
  boroughRows: BoroughComparisonRow[];
  categoryRows: CategorySummaryRow[];
  agedRecords: AgedRecordItem[];
  recommendations: PriorityRecommendation[];
  refTs: number | null;
}): string {
  const { report, records, boroughRows, categoryRows, agedRecords, recommendations, refTs } = params;
  const openCount = records.filter((r) => r.statusGroup === 'open').length;
  const closedCount = records.filter((r) => r.statusGroup === 'closed').length;
  const unknownCount = records.filter((r) => r.statusGroup === 'unknown').length;
  const known = openCount + closedCount;
  const openPct = known > 0 ? `${((openCount / known) * 100).toFixed(1)}%` : 'N/A';

  const lines: string[] = [
    `311 PRIORITY REVIEW ASSISTANT — SAMPLE-BASED SHIFT HANDOFF REPORT`,
    `Notice: All metrics below reflect a sampled extract and must not be represented as complete citywide population totals.`,
    ``,
    `1. DATASET INFORMATION`,
    `- Source file: ${report.fileName} (${(report.fileSizeBytes / 1024).toFixed(1)} KB)`,
    `- Sampled dates present: ${report.distinctDays.length > 0 ? report.distinctDays.join(', ') : 'None parsed'}`,
    `- Analysis reference timestamp: ${refTs !== null ? formatSnapshotDateTime(refTs) : 'Unavailable'}`,
    ``,
    `2. TOTAL SAMPLED REQUESTS & OPEN STATISTICS`,
    `- Total valid records in active view: ${records.length.toLocaleString()} (of ${report.validRecords.toLocaleString()} deduplicated dataset records)`,
    `- Open / Pending: ${openCount.toLocaleString()} | Closed: ${closedCount.toLocaleString()} | Unknown Status: ${unknownCount.toLocaleString()}`,
    `- Open Request Percentage (Open / Known Status): ${openPct}`,
    ``,
    `3. BOROUGH COMPARISON HIGHLIGHTS`,
    ...boroughRows.map(
      (b) =>
        `- ${formatBoroughLabel(b.borough)}: ${b.totalRequests.toLocaleString()} total (${b.sharePct.toFixed(
          1
        )}% share) | ${b.openCount.toLocaleString()} open (${
          b.openPct !== null ? `${b.openPct.toFixed(1)}%` : 'N/A'
        } of known) | Oldest open: ${
          b.oldestOpenAgeDays !== null ? `${b.oldestOpenAgeDays.toFixed(1)}d (#${b.oldestOpenId})` : 'N/A'
        }`
    ),
    ``,
    `4. IMPORTANT COMPLAINT CATEGORIES`,
    ...categoryRows.slice(0, 6).map(
      (c) =>
        `- ${c.category}: ${c.total.toLocaleString()} (${c.sharePct.toFixed(
          1
        )}%) | ${c.openCount.toLocaleString()} open (${
          c.openPct !== null ? `${c.openPct.toFixed(1)}%` : 'N/A'
        })`
    ),
    ``,
    `5. OLDEST UNRESOLVED REQUESTS (TOP 5)`,
    ...(agedRecords.length > 0
      ? agedRecords.slice(0, 5).map(
          (a) =>
            `- #${a.record.uniqueId} | ${formatBoroughLabel(a.record.borough)} | ${
              a.record.complaintTypeRaw || a.record.category
            } | Status: ${a.record.statusRaw} | Age: ${a.ageDays.toFixed(1)} days`
        )
      : [`- No open records with valid Created Date values in the current selection.`]),
    ``,
    `6. RECOMMENDED ITEMS FOR HUMAN REVIEW`,
    ...recommendations.map(
      (rec) =>
        `- [${rec.ruleLabel}] ${rec.title}: ${rec.explanation} (Sample IDs: ${rec.sampleIds
          .map((id) => `#${id}`)
          .join(', ')})`
    ),
    ``,
    `7. DATA QUALITY WARNINGS`,
    ...(report.warnings.length > 0
      ? report.warnings.map((w) => `- ${w}`)
      : [`- No missing boroughs, unknown statuses, duplicate IDs, or invalid timestamps detected.`]),
    ``,
    `8. DATASET LIMITATIONS`,
    `- Sampled extract covers selected dates only (${report.distinctDays.length} distinct day(s)); not a complete municipal population.`,
    `- Street addresses and geographic coordinates are omitted when not present in the uploaded extract.`,
    `- Differences across boroughs reflect reporting behavior and sampling scope; no population denominators are assumed.`,
    ``,
    `9. RECOMMENDED NEXT STEPS FOR SHIFT HANDOFF`,
    `- Verify desk ownership and latest status on the top unresolved record(s) listed in Section 5 using the Evidence Table.`,
    `- Review any ${unknownCount.toLocaleString()} unknown-status record(s) in the active selection before drawing closure-rate conclusions.`,
    `- Obtain a continuous multi-week or full-backlog export before finalizing borough-level resource allocation.`,
  ];

  return lines.join('\n');
}

function sanitizeTextForWinAnsiPdf(input: string): string {
  return input
    .replace(/\u2014/g, ' -- ')
    .replace(/\u2013/g, '-')
    .replace(/\u00b7/g, '|')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u00d7/g, 'x')
    .replace(/\u00b1/g, '+/-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, '?');
}

export function exportHandoffPdf(reportText: string, fileName = '311_shift_handoff_report.pdf'): void {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const margin = 44;
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('311 Priority Review Assistant - Shift Handoff Report', margin, margin);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  const safeText = sanitizeTextForWinAnsiPdf(reportText);
  const wrappedLines = doc.splitTextToSize(safeText, maxWidth) as string[];
  let y = margin + 24;
  const lineHeight = 13;

  for (const line of wrappedLines) {
    if (y > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += lineHeight;
  }

  doc.save(fileName);
}
