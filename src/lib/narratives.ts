/**
 * Statistical Narrative Generator
 * Deterministic, client-side, zero external dependencies.
 * Generates human-readable explanations from anomaly statistics.
 */

export interface NarrativeAnomalyInput {
  borough: string;
  problem: string;
  day?: string;
  latestDay?: string;
  count?: number;
  latestCount?: number;
  baselineMean: number;
  baselineStd: number;
  zScore: number;
  pctChange: number;
  severity?: 'critical' | 'high' | 'medium';
}

export interface NarrativeContext {
  getDotPermits?: (borough: string, day: string) => Array<{ id: string; corridor?: string }>;
  getTopCorridor?: (
    borough: string,
    problem: string,
    day: string
  ) => { name: string; count: number } | null;
  getTemperature?: (day: string) => number | undefined;
  getStreetCleaningChanged?: (borough: string) => boolean;
}

export interface AnomalyCardContent {
  html: string;
  severity: 'critical' | 'high' | 'medium';
  zScore: number;
  pctChange: number;
  actionable: boolean;
}

const NARRATIVE_CONFIG = {
  SIGNIFICANT_Z: 2.5,
  NOTABLE_PCT: 25,
  MAX_CORRIDORS: 1,
};

function formatNumber(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString('en-US') : '0';
}

/**
 * Escape HTML to prevent XSS
 */
export function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Generate base narrative from anomaly object
 */
export function generateAnomalyNarrative(
  anomaly: NarrativeAnomalyInput,
  context: NarrativeContext = {}
): string {
  const {
    borough,
    problem,
    baselineMean,
    baselineStd,
    zScore,
    pctChange,
    severity,
  } = anomaly;

  const day = anomaly.day ?? anomaly.latestDay ?? '';
  const count = anomaly.count ?? anomaly.latestCount ?? 0;
  const dayLabel = day ? day.slice(5).replace('-', '/') : 'recent day';

  let narrative = `<strong>${escapeHtml(borough)} · ${escapeHtml(problem)}</strong>: `;
  narrative += `${formatNumber(count)} requests on ${escapeHtml(dayLabel)} `;
  narrative += `(baseline: ${formatNumber(Math.round(baselineMean))} ± ${formatNumber(Math.round(baselineStd))}) `;
  narrative += `→ <span class="narrative-delta ${pctChange >= 0 ? 'up' : 'down'}">${pctChange >= 0 ? '+' : ''}${pctChange.toFixed(0)}%</span>`;

  if (zScore >= NARRATIVE_CONFIG.SIGNIFICANT_Z) {
    narrative += ` <span class="narrative-badge critical">Critical (z=${zScore.toFixed(1)})</span>`;
  } else if (severity === 'high') {
    narrative += ` <span class="narrative-badge high">High</span>`;
  }

  if (context.getTopCorridor && day) {
    const corridor = context.getTopCorridor(borough, problem, day);
    if (corridor && corridor.count >= 3) {
      narrative += `. Concentrated at <strong>${escapeHtml(corridor.name)}</strong> (${formatNumber(corridor.count)} requests)`;
    }
  }

  return narrative;
}

/**
 * Generate aging alert narrative
 */
export function generateAgingNarrative({
  borough,
  count,
  thresholdHours = 48,
}: {
  borough: string;
  count: number;
  thresholdHours?: number;
}): string {
  if (!count) return '';
  return `<strong>${escapeHtml(borough)}</strong>: ${formatNumber(count)} requests open &gt;${thresholdHours}h — review queue for SLA risk`;
}

/**
 * Generate trend spike narrative
 */
export function generateTrendNarrative({
  borough,
  problem,
  pctChange,
  day,
  priorDay,
}: {
  borough: string;
  problem: string;
  pctChange: number;
  day?: string;
  priorDay?: string;
}): string {
  const direction = pctChange > 0 ? 'increase' : 'decrease';
  const dayLabel = day?.slice(5).replace('-', '/') || 'today';
  const priorLabel = priorDay?.slice(5).replace('-', '/') || 'prior day';

  return `<strong>${escapeHtml(borough)} · ${escapeHtml(problem)}</strong>: ${Math.abs(pctChange).toFixed(0)}% ${direction} vs ${escapeHtml(priorLabel)} (${escapeHtml(dayLabel)})`;
}

/**
 * Generate cluster narrative
 */
export function generateClusterNarrative({
  borough,
  problem,
  count,
  day,
}: {
  borough: string;
  problem: string;
  count: number;
  day?: string;
}): string {
  const dayLabel = day?.slice(5).replace('-', '/') || 'today';
  return `<strong>${escapeHtml(borough)}</strong>: ${escapeHtml(problem)} cluster — ${formatNumber(count)} requests on ${escapeHtml(dayLabel)}`;
}

interface EnrichmentRule {
  id: string;
  match: (anomaly: NarrativeAnomalyInput) => boolean;
  enrich: (anomaly: NarrativeAnomalyInput, ctx: NarrativeContext) => string;
}

const ENRICHMENT_RULES: EnrichmentRule[] = [
  {
    id: 'noise-dot-permits',
    match: (anomaly) => /Noise/i.test(anomaly.problem),
    enrich: (anomaly, ctx) => {
      const day = anomaly.day ?? anomaly.latestDay ?? '';
      const permits = day ? ctx.getDotPermits?.(anomaly.borough, day) : undefined;
      if (permits && permits.length > 0) {
        return ` Correlates with ${permits.length} active DOT street work permit${permits.length > 1 ? 's' : ''} in ${escapeHtml(anomaly.borough)} on ${escapeHtml(day.slice(5).replace('-', '/'))}.`;
      }
      return '';
    },
  },
  {
    id: 'encampment-cold',
    match: (anomaly) => /Encampment|Homeless/i.test(anomaly.problem),
    enrich: (anomaly, ctx) => {
      const day = anomaly.day ?? anomaly.latestDay ?? '';
      const temp = day ? ctx.getTemperature?.(day) : undefined;
      if (temp !== undefined && temp < 10) {
        return ` Temperature dropped to ${temp}°C — shelter demand typically increases in cold weather.`;
      }
      return '';
    },
  },
  {
    id: 'parking-schedule',
    match: (anomaly) => /Illegal Parking/i.test(anomaly.problem),
    enrich: (anomaly, ctx) => {
      const changed = ctx.getStreetCleaningChanged?.(anomaly.borough);
      if (changed) {
        return ` Street cleaning schedule changed in ${escapeHtml(anomaly.borough)} effective this week.`;
      }
      return '';
    },
  },
  {
    id: 'sanitary-heat',
    match: (anomaly) => /UNSANITARY|Dirty/i.test(anomaly.problem),
    enrich: (anomaly, ctx) => {
      const day = anomaly.day ?? anomaly.latestDay ?? '';
      const temp = day ? ctx.getTemperature?.(day) : undefined;
      if (temp !== undefined && temp > 28) {
        return ` High temperature (${temp}°C) correlates with increased waste-related complaints.`;
      }
      return '';
    },
  },
];

/**
 * Apply rule-based enrichment to base narrative
 */
export function enrichNarrative(
  baseNarrative: string,
  anomaly: NarrativeAnomalyInput,
  context: NarrativeContext = {}
): string {
  let enriched = baseNarrative;

  for (const rule of ENRICHMENT_RULES) {
    if (rule.match(anomaly)) {
      const addition = rule.enrich(anomaly, context);
      if (addition) {
        enriched += `<span class="narrative-enrichment">${addition}</span>`;
      }
    }
  }

  return enriched;
}

/**
 * High-level: Generate full anomaly card content
 */
export function buildAnomalyCardContent(
  anomaly: NarrativeAnomalyInput,
  context: NarrativeContext = {}
): AnomalyCardContent {
  const base = generateAnomalyNarrative(anomaly, context);
  const enriched = enrichNarrative(base, anomaly, context);

  return {
    html: enriched,
    severity:
      anomaly.severity ||
      (anomaly.zScore >= 3 ? 'critical' : anomaly.zScore >= 2.5 ? 'high' : 'medium'),
    zScore: anomaly.zScore,
    pctChange: anomaly.pctChange,
    actionable: true,
  };
}

/**
 * Context stubs for development/testing
 */
export const DEV_CONTEXT: NarrativeContext = {
  getDotPermits: (borough, day) => {
    const mock: Record<string, Record<string, Array<{ id: string; corridor: string }>>> = {
      BROOKLYN: { '2026-08-30': [{ id: 'DOT-2026-045', corridor: 'Atlantic Ave' }] },
      QUEENS: { '2026-08-30': [{ id: 'DOT-2026-032', corridor: 'Hillside Ave' }] },
    };
    return mock[borough]?.[day] || [];
  },

  getTopCorridor: (borough, problem, day) => {
    const mock: Record<string, Record<string, Record<string, { name: string; count: number }>>> = {
      BROOKLYN: { 'Noise - Residential': { '2026-08-30': { name: 'Bedford Ave', count: 28 } } },
      BRONX: { Rodent: { '2026-08-30': { name: '145th St', count: 12 } } },
    };
    return mock[borough]?.[problem]?.[day] || null;
  },

  getTemperature: (day) => {
    const mock: Record<string, number> = { '2026-08-30': 18, '2026-08-12': 8, '2026-08-21': 24 };
    return mock[day];
  },

  getStreetCleaningChanged: (borough) => {
    return borough === 'QUEENS' || borough === 'BROOKLYN';
  },
};
