import { formatHours, formatShortDay, formatSnapshotDateTime } from './dates';
import type {
  AnomalyItem,
  BoroughStat,
  DatasetMeta,
  ExtractDiff,
  FilterState,
  HeatmapCell,
  KpiSummary,
  MorningInsight,
  ServiceRequest,
  TimelinePoint,
} from '../types/requests';

// Official 2020 US Census population & land area (sq mi) for NYC Boroughs
export const NYC_BOROUGH_REF: Record<string, { population: number; areaSqMi: number; label: string }> = {
  BROOKLYN: { population: 2_736_074, areaSqMi: 69.4, label: 'Brooklyn' },
  QUEENS: { population: 2_405_464, areaSqMi: 108.7, label: 'Queens' },
  MANHATTAN: { population: 1_694_251, areaSqMi: 22.7, label: 'Manhattan' },
  BRONX: { population: 1_472_654, areaSqMi: 42.2, label: 'Bronx' },
  'STATEN ISLAND': { population: 495_747, areaSqMi: 57.5, label: 'Staten Island' },
};

export function formatBoroughName(b: string): string {
  const ref = NYC_BOROUGH_REF[b.toUpperCase()];
  if (ref) return ref.label;
  return b
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function filterRequests(requests: ServiceRequest[], filters: FilterState): ServiceRequest[] {
  const q = filters.search.trim().toLowerCase();
  return requests.filter((r) => {
    if (filters.borough !== 'ALL' && r.borough !== filters.borough) return false;
    if (filters.problem !== 'ALL' && r.problem !== filters.problem) return false;
    if (filters.agency !== 'ALL' && r.agency !== filters.agency) return false;
    if (filters.day !== 'ALL' && r.dayKey !== filters.day) return false;

    if (filters.status !== 'ALL') {
      if (filters.status === 'OPEN_ONLY' && !r.isOpen) return false;
      else if (filters.status === 'OVERDUE_48' && !r.isOverdue48) return false;
      else if (
        filters.status !== 'OPEN_ONLY' &&
        filters.status !== 'OVERDUE_48' &&
        r.status.toLowerCase() !== filters.status.toLowerCase()
      ) {
        return false;
      }
    }

    if (filters.ageBucket !== 'ALL') {
      if (!r.isOpen) return false;
      if (filters.ageBucket === '>24h' && r.ageHours <= 24) return false;
      if (filters.ageBucket === '>48h' && r.ageHours <= 48) return false;
      if (filters.ageBucket === '>72h' && r.ageHours <= 72) return false;
    }

    if (q) {
      const match =
        r.uniqueKey.toLowerCase().includes(q) ||
        r.problem.toLowerCase().includes(q) ||
        r.problemDetail.toLowerCase().includes(q) ||
        r.borough.toLowerCase().includes(q) ||
        r.agency.toLowerCase().includes(q) ||
        r.incidentAddress.toLowerCase().includes(q) ||
        r.streetName.toLowerCase().includes(q);
      if (!match) return false;
    }

    return true;
  });
}

export function computeKpis(requests: ServiceRequest[]): KpiSummary {
  let openCount = 0;
  let inProgressCount = 0;
  let closedCount = 0;
  let overdue48Count = 0;
  const closeHours: number[] = [];
  let oldestOpen: ServiceRequest | null = null;
  const dayMap = new Map<string, number>();

  for (const r of requests) {
    dayMap.set(r.dayKey, (dayMap.get(r.dayKey) || 0) + 1);
    if (r.isOpen) {
      openCount++;
      if (r.status.toLowerCase() === 'in progress') inProgressCount++;
      if (r.isOverdue48) overdue48Count++;
      if (!oldestOpen || r.ageHours > oldestOpen.ageHours) {
        oldestOpen = r;
      }
    } else {
      closedCount++;
      if (r.closedTs !== null) {
        closeHours.push(r.ageHours);
      }
    }
  }

  const dailyCounts = Array.from(dayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dayKey, count]) => ({ dayKey, count }));

  const latestDayCount = dailyCounts.length > 0 ? dailyCounts[dailyCounts.length - 1].count : 0;
  const prevDayCount = dailyCounts.length > 1 ? dailyCounts[dailyCounts.length - 2].count : 0;
  const dayOverDayPct =
    prevDayCount > 0 ? ((latestDayCount - prevDayCount) / prevDayCount) * 100 : null;

  const avgCloseHours =
    closeHours.length > 0 ? closeHours.reduce((a, b) => a + b, 0) / closeHours.length : null;

  return {
    total: requests.length,
    openCount,
    inProgressCount,
    closedCount,
    openRatePct: requests.length > 0 ? (openCount / requests.length) * 100 : 0,
    overdue48Count,
    avgCloseHours,
    medianCloseHours: median(closeHours),
    latestDayCount,
    prevDayCount,
    dayOverDayPct,
    oldestOpen,
    dailyCounts,
  };
}

export function computeBoroughStats(requests: ServiceRequest[]): BoroughStat[] {
  const map = new Map<
    string,
    { total: number; openCount: number; overdue48Count: number; openAges: number[] }
  >();

  for (const b of Object.keys(NYC_BOROUGH_REF)) {
    map.set(b, { total: 0, openCount: 0, overdue48Count: 0, openAges: [] });
  }

  for (const r of requests) {
    const key = r.borough.toUpperCase();
    let entry = map.get(key);
    if (!entry) {
      entry = { total: 0, openCount: 0, overdue48Count: 0, openAges: [] };
      map.set(key, entry);
    }
    entry.total++;
    if (r.isOpen) {
      entry.openCount++;
      entry.openAges.push(r.ageHours);
      if (r.isOverdue48) entry.overdue48Count++;
    }
  }

  const result: BoroughStat[] = [];
  for (const [borough, s] of map.entries()) {
    if (s.total === 0 && !NYC_BOROUGH_REF[borough]) continue;
    const ref = NYC_BOROUGH_REF[borough] || { population: 1_000_000, areaSqMi: 50, label: borough };
    result.push({
      borough,
      total: s.total,
      openCount: s.openCount,
      overdue48Count: s.overdue48Count,
      medianOpenAgeHours: median(s.openAges),
      per100k: (s.total / ref.population) * 100_000,
      perSqMi: s.total / ref.areaSqMi,
      population: ref.population,
      areaSqMi: ref.areaSqMi,
    });
  }

  return result.sort((a, b) => b.total - a.total);
}

export function computeTimelineStats(requests: ServiceRequest[]): TimelinePoint[] {
  const map = new Map<string, { total: number; open: number; closed: number }>();
  for (const r of requests) {
    const cur = map.get(r.dayKey) || { total: 0, open: 0, closed: 0 };
    cur.total++;
    if (r.isOpen) cur.open++;
    else cur.closed++;
    map.set(r.dayKey, cur);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-20)
    .map(([dayKey, v]) => ({
      dayKey,
      label: formatShortDay(dayKey),
      ...v,
    }));
}

export function computeAgingHeatmap(
  requests: ServiceRequest[],
  topProblemsLimit = 10
): { boroughs: string[]; problems: string[]; cells: HeatmapCell[] } {
  const problemCounts = new Map<string, number>();
  for (const r of requests) {
    if (r.isOpen) {
      problemCounts.set(r.problem, (problemCounts.get(r.problem) || 0) + 1);
    }
  }
  const problems = Array.from(problemCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topProblemsLimit)
    .map(([p]) => p);

  const boroughs = ['BRONX', 'BROOKLYN', 'MANHATTAN', 'QUEENS', 'STATEN ISLAND'];
  const cellMap = new Map<string, { openAges: number[]; totalCount: number; keys: string[] }>();

  for (const r of requests) {
    if (!problems.includes(r.problem)) continue;
    const key = `${r.borough}||${r.problem}`;
    const entry = cellMap.get(key) || { openAges: [], totalCount: 0, keys: [] };
    entry.totalCount++;
    if (r.isOpen) {
      entry.openAges.push(r.ageHours);
      if (entry.keys.length < 8) entry.keys.push(r.uniqueKey);
    }
    cellMap.set(key, entry);
  }

  const cells: HeatmapCell[] = [];
  for (const borough of boroughs) {
    for (const problem of problems) {
      const entry = cellMap.get(`${borough}||${problem}`);
      if (!entry || entry.openAges.length === 0) continue;
      cells.push({
        borough,
        problem,
        openCount: entry.openAges.length,
        totalCount: entry.totalCount,
        medianAgeHours: median(entry.openAges) || 0,
        maxAgeHours: Math.max(...entry.openAges),
        sampleKeys: entry.keys,
      });
    }
  }

  return { boroughs, problems, cells };
}

export interface ProblemBoroughRow {
  problem: string;
  total: number;
  byBorough: Record<string, number>;
}

export function computeProblemsBreakdown(requests: ServiceRequest[], limit = 15): ProblemBoroughRow[] {
  const map = new Map<string, { total: number; byBorough: Record<string, number> }>();
  for (const r of requests) {
    const entry = map.get(r.problem) || { total: 0, byBorough: {} };
    entry.total++;
    entry.byBorough[r.borough] = (entry.byBorough[r.borough] || 0) + 1;
    map.set(r.problem, entry);
  }

  return Array.from(map.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, limit)
    .map(([problem, v]) => ({ problem, ...v }));
}

export function computeAnomalies(requests: ServiceRequest[]): AnomalyItem[] {
  const daysSet = new Set<string>();
  for (const r of requests) daysSet.add(r.dayKey);
  const days = Array.from(daysSet).sort();
  if (days.length < 2) return [];

  const latestDay = days[days.length - 1];
  const baselineDays = days.slice(0, -1);

  const pairMap = new Map<string, { borough: string; problem: string; byDay: Map<string, number>; latestKeys: string[] }>();
  for (const r of requests) {
    const id = `${r.borough}||${r.problem}`;
    let entry = pairMap.get(id);
    if (!entry) {
      entry = { borough: r.borough, problem: r.problem, byDay: new Map(), latestKeys: [] };
      pairMap.set(id, entry);
    }
    entry.byDay.set(r.dayKey, (entry.byDay.get(r.dayKey) || 0) + 1);
    if (r.dayKey === latestDay && entry.latestKeys.length < 6) {
      entry.latestKeys.push(r.uniqueKey);
    }
  }

  const anomalies: AnomalyItem[] = [];
  for (const [id, entry] of pairMap.entries()) {
    const latestCount = entry.byDay.get(latestDay) || 0;
    if (latestCount < 10) continue;

    const baseCounts = baselineDays.map((d) => entry.byDay.get(d) || 0);
    const mean = baseCounts.reduce((a, b) => a + b, 0) / baseCounts.length;
    if (mean < 2) continue;

    const variance =
      baseCounts.reduce((acc, c) => acc + Math.pow(c - mean, 2), 0) /
      Math.max(1, baseCounts.length - 1);
    // Floor std at max(sqrt(mean), 2) to prevent zero-variance explosions on flat counts
    const std = Math.max(Math.sqrt(variance), Math.sqrt(mean) * 0.5, 2);
    const zScore = (latestCount - mean) / std;
    const pctChange = ((latestCount - mean) / mean) * 100;

    if (zScore >= 2.0 && pctChange >= 30) {
      anomalies.push({
        id,
        borough: entry.borough,
        problem: entry.problem,
        latestDay,
        latestCount,
        baselineMean: mean,
        baselineStd: std,
        pctChange,
        zScore,
        severity: zScore >= 3.5 || pctChange >= 80 ? 'high' : 'medium',
        sampleKeys: entry.latestKeys,
      });
    }
  }

  return anomalies.sort((a, b) => b.zScore - a.zScore);
}

export function computeMorningInsights(
  requests: ServiceRequest[],
  anomalies: AnomalyItem[]
): MorningInsight[] {
  const insights: MorningInsight[] = [];
  const boroughStats = computeBoroughStats(requests);
  const topVolBorough = boroughStats[0];

  // 1. Top spike anomaly
  if (anomalies.length > 0) {
    const top = anomalies[0];
    insights.push({
      id: 'insight-spike',
      severity: 'critical',
      title: `${formatBoroughName(top.borough)} ${top.problem} +${Math.round(top.pctChange)}% vs prior baseline`,
      detail: `${top.latestCount} requests on ${formatShortDay(top.latestDay)} vs ${top.baselineMean.toFixed(1)}/day baseline (z=${top.zScore.toFixed(1)})`,
      actionLabel: 'Inspect spike',
      filterPatch: { borough: top.borough, problem: top.problem, day: top.latestDay },
      targetChart: 'timeline',
      traceKeys: top.sampleKeys,
    });
  }

  // 2. Aging backlog divergence (compare highest overdue >48h borough vs highest volume)
  const sortedByOverdue = [...boroughStats].sort((a, b) => b.overdue48Count - a.overdue48Count);
  const worstAging = sortedByOverdue[0];
  if (worstAging && worstAging.overdue48Count > 0) {
    const overdueRows = requests
      .filter((r) => r.borough === worstAging.borough && r.isOverdue48)
      .sort((a, b) => b.ageHours - a.ageHours);
    const oldest = overdueRows[0];
    const divergenceNote =
      topVolBorough && topVolBorough.borough !== worstAging.borough
        ? ` — despite ${formatBoroughName(topVolBorough.borough)} leading total volume (${topVolBorough.total.toLocaleString()})`
        : '';
    insights.push({
      id: 'insight-aging',
      severity: 'warning',
      title: `${worstAging.overdue48Count} cases open >48h in ${formatBoroughName(worstAging.borough)}`,
      detail: `Oldest unresolved #${oldest?.uniqueKey} (${formatHours(oldest?.ageHours)})${divergenceNote}`,
      actionLabel: 'Review backlog',
      filterPatch: { borough: worstAging.borough, status: 'OVERDUE_48', ageBucket: '>48h' },
      targetChart: 'heatmap',
      traceKeys: overdueRows.slice(0, 5).map((r) => r.uniqueKey),
    });
  }

  // 3. Localized street-level cluster (top street+problem with >=4 cases)
  const streetMap = new Map<string, { street: string; borough: string; problem: string; count: number; latestDayCount: number; keys: string[] }>();
  const days = Array.from(new Set(requests.map((r) => r.dayKey))).sort();
  const latestDay = days[days.length - 1];

  for (const r of requests) {
    if (!r.streetName) continue;
    const key = `${r.borough}||${r.streetName}||${r.problem}`;
    const entry = streetMap.get(key) || {
      street: r.streetName,
      borough: r.borough,
      problem: r.problem,
      count: 0,
      latestDayCount: 0,
      keys: [],
    };
    entry.count++;
    if (r.dayKey === latestDay) entry.latestDayCount++;
    if (entry.keys.length < 6) entry.keys.push(r.uniqueKey);
    streetMap.set(key, entry);
  }

  const topCluster = Array.from(streetMap.values())
    .filter((c) => c.count >= 5)
    .sort((a, b) => b.latestDayCount * 2 + b.count - (a.latestDayCount * 2 + a.count))[0];

  if (topCluster) {
    insights.push({
      id: 'insight-cluster',
      severity: 'info',
      title: `${topCluster.problem} cluster: ${topCluster.street}, ${formatBoroughName(topCluster.borough)}`,
      detail: `${topCluster.count} requests in extract (${topCluster.latestDayCount} on ${formatShortDay(latestDay)})`,
      actionLabel: 'Trace records',
      filterPatch: { borough: topCluster.borough, problem: topCluster.problem, search: topCluster.street },
      targetChart: 'boroughs',
      traceKeys: topCluster.keys,
    });
  }

  return insights;
}

export function computeExtractDiff(
  baseline: ServiceRequest[],
  current: ServiceRequest[]
): ExtractDiff {
  const baseMap = new Map<string, ServiceRequest>();
  for (const r of baseline) baseMap.set(r.uniqueKey, r);

  const newRequests: ServiceRequest[] = [];
  const closedRequests: ServiceRequest[] = [];
  const agedRequests: ServiceRequest[] = [];
  const reopenedRequests: ServiceRequest[] = [];

  for (const cur of current) {
    const prev = baseMap.get(cur.uniqueKey);
    if (!prev) {
      newRequests.push(cur);
    } else if (prev.isOpen && !cur.isOpen) {
      closedRequests.push(cur);
    } else if (prev.isOpen && cur.isOpen) {
      agedRequests.push(cur);
    } else if (!prev.isOpen && cur.isOpen) {
      reopenedRequests.push(cur);
    }
  }

  agedRequests.sort((a, b) => b.ageHours - a.ageHours);
  newRequests.sort((a, b) => b.createdTs - a.createdTs);
  closedRequests.sort((a, b) => (b.closedTs || 0) - (a.closedTs || 0));

  return { newRequests, closedRequests, agedRequests, reopenedRequests };
}

export function buildHandoffMarkdown(
  allRequests: ServiceRequest[],
  filteredRequests: ServiceRequest[],
  insights: MorningInsight[],
  anomalies: AnomalyItem[],
  filters: FilterState,
  meta: DatasetMeta | null
): string {
  const kpis = computeKpis(filteredRequests);
  const boroughStats = computeBoroughStats(allRequests);
  const topVol = boroughStats[0];
  const topAging = [...boroughStats].sort((a, b) => b.overdue48Count - a.overdue48Count)[0];
  const activeFilterDesc = [
    filters.borough !== 'ALL' ? `Borough=${filters.borough}` : null,
    filters.problem !== 'ALL' ? `Problem=${filters.problem}` : null,
    filters.agency !== 'ALL' ? `Agency=${filters.agency}` : null,
    filters.status !== 'ALL' ? `Status=${filters.status}` : null,
    filters.ageBucket !== 'ALL' ? `Age=${filters.ageBucket}` : null,
    filters.day !== 'ALL' ? `Day=${filters.day}` : null,
    filters.search ? `Search="${filters.search}"` : null,
  ]
    .filter(Boolean)
    .join(', ') || 'Full extract (unfiltered)';

  const lines = [
    `# NYC 311 Morning Shift Handoff Brief`,
    `- **Extract**: ${meta?.fileName || 'Sample Extract'} (${allRequests.length.toLocaleString()} rows across ${meta?.dayCount || 4} days)`,
    `- **As-of Snapshot**: ${meta ? formatSnapshotDateTime(meta.snapshotTs) : '—'}`,
    `- **Active View**: ${activeFilterDesc} (${filteredRequests.length.toLocaleString()} matching requests)`,
    ``,
    `## Key Operational Decision`,
    topVol && topAging && topVol.borough !== topAging.borough
      ? `Separate **volume triage** (${formatBoroughName(topVol.borough)}: ${topVol.total.toLocaleString()} requests) from **aging escalation** (${formatBoroughName(topAging.borough)}: ${topAging.overdue48Count} open >48h, oldest #${kpis.oldestOpen?.uniqueKey || '—'}).`
      : `Prioritize ${kpis.overdue48Count} unresolved requests open >48h and ${anomalies.length} detected day-over-day spikes.`,
    ``,
    `## Morning Insights & Traceable Keys`,
    ...insights.map(
      (ins) =>
        `- **${ins.title}**: ${ins.detail} (Keys: ${ins.traceKeys.map((k) => `#${k}`).join(', ')})`
    ),
    ``,
    `## Active View Summary`,
    `- Open requests: ${kpis.openCount.toLocaleString()} (${kpis.openRatePct.toFixed(1)}%)`,
    `- Overdue >48h: ${kpis.overdue48Count.toLocaleString()}`,
    `- Median close time: ${formatHours(kpis.medianCloseHours)}`,
    kpis.oldestOpen
      ? `- Oldest open in view: #${kpis.oldestOpen.uniqueKey} (${kpis.oldestOpen.problem}, ${formatBoroughName(kpis.oldestOpen.borough)}, ${formatHours(kpis.oldestOpen.ageHours)})`
      : '',
    ``,
    `## Comparison Limits & Next Steps`,
    `- **Window Limit**: ${meta?.dayCount || 4}-day extract cannot establish day-of-week seasonality or multi-week baselines.`,
    `- **Normalization Limit**: Per-100k rates use 2020 Census resident population and exclude daytime commuter volume.`,
    `- **Next Action**: Cross-reference top spikes with DOT street permits / agency dispatch logs and confirm SLA status on #${kpis.oldestOpen?.uniqueKey || 'top overdue keys'}.`,
  ].filter((l) => l !== '');

  return lines.join('\n');
}
