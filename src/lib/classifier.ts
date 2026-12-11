import type { BroadCategory, ClassificationMappingInspection, ServiceRecord } from '../types/dataset';

export const BROAD_CATEGORIES: BroadCategory[] = [
  'Sanitation and Garbage',
  'Water and Plumbing',
  'Road and Infrastructure',
  'Noise Complaints',
  'Streetlight and Electrical',
  'Public Safety',
  'Environmental Issues',
  'Housing and Building Issues',
  'Parking and Traffic',
  'Other / Unclassified',
];

interface RuleDef {
  category: BroadCategory;
  patterns: RegExp[];
  label: string;
}

const CLASSIFICATION_RULES: RuleDef[] = [
  {
    category: 'Noise Complaints',
    label: 'Noise keywords',
    patterns: [/\bnoise\b/i, /loud music/i, /banging\/pounding/i, /barking/i, /jackhammer/i],
  },
  {
    category: 'Parking and Traffic',
    label: 'Parking & traffic keywords',
    patterns: [
      /illegal parking/i,
      /blocked driveway/i,
      /traffic/i,
      /parking/i,
      /double parked/i,
      /hydrant/i,
      /crosswalk/i,
      /bike lane/i,
    ],
  },
  {
    category: 'Sanitation and Garbage',
    label: 'Sanitation & waste keywords',
    patterns: [
      /dirty condition/i,
      /missed collection/i,
      /sanitation/i,
      /garbage/i,
      /trash/i,
      /litter/i,
      /dumping/i,
      /recycling/i,
      /overflowing/i,
      /dead animal/i,
      /derelict/i,
    ],
  },
  {
    category: 'Water and Plumbing',
    label: 'Water & plumbing keywords',
    patterns: [
      /water system/i,
      /plumbing/i,
      /water leak/i,
      /sewer/i,
      /catch basin/i,
      /no water/i,
      /drinking water/i,
      /pipe/i,
      /flood/i,
    ],
  },
  {
    category: 'Streetlight and Electrical',
    label: 'Streetlight & electrical keywords',
    patterns: [
      /street light/i,
      /streetlight/i,
      /traffic signal/i,
      /electrical/i,
      /power outage/i,
      /lamp/i,
      /wiring/i,
    ],
  },
  {
    category: 'Road and Infrastructure',
    label: 'Road & infrastructure keywords',
    patterns: [
      /street condition/i,
      /sidewalk/i,
      /pothole/i,
      /curb/i,
      /highway/i,
      /bridge/i,
      /manhole/i,
      /cave-in/i,
      /roadway/i,
      /paving/i,
    ],
  },
  {
    category: 'Housing and Building Issues',
    label: 'Housing & building keywords',
    patterns: [
      /heat\/hot water/i,
      /hot water/i,
      /\bheat\b/i,
      /unsanitary condition/i,
      /paint\/plaster/i,
      /building/i,
      /elevator/i,
      /flooring/i,
      /door\/window/i,
      /housing/i,
      /appliance/i,
      /construction/i,
      /boilers?/i,
    ],
  },
  {
    category: 'Environmental Issues',
    label: 'Environmental & pest keywords',
    patterns: [
      /rodent/i,
      /air quality/i,
      /asbestos/i,
      /lead/i,
      /mold/i,
      /odor/i,
      /tree/i,
      /smoke/i,
      /chemical/i,
      /hazardous/i,
      /pest/i,
    ],
  },
  {
    category: 'Public Safety',
    label: 'Public safety & outreach keywords',
    patterns: [
      /homeless/i,
      /encampment/i,
      /drug/i,
      /panhandling/i,
      /disorderly/i,
      /safety/i,
      /graffiti/i,
      /non-emergency police/i,
      /emergency/i,
    ],
  },
];

export interface ClassificationOutcome {
  category: BroadCategory;
  method: 'type-mapping' | 'keyword-rule' | 'unclassified' | 'unavailable';
  confidence: 'high' | 'medium' | 'low';
  rule: string;
}

export function classifyComplaint(
  complaintTypeRaw: string,
  descriptorRaw: string,
  hasTypeColumn: boolean,
  hasDescriptorColumn: boolean
): ClassificationOutcome {
  if (!hasTypeColumn && !hasDescriptorColumn) {
    return {
      category: 'Unavailable',
      method: 'unavailable',
      confidence: 'low',
      rule: 'No complaint type or descriptor column mapped',
    };
  }

  const cleanType = complaintTypeRaw.trim();
  const cleanDesc = descriptorRaw.trim();

  if (cleanType) {
    for (const rule of CLASSIFICATION_RULES) {
      if (rule.patterns.some((re) => re.test(cleanType))) {
        return {
          category: rule.category,
          method: 'type-mapping',
          confidence: 'high',
          rule: `Mapped via ${rule.label}`,
        };
      }
    }
    if (cleanDesc) {
      for (const rule of CLASSIFICATION_RULES) {
        if (rule.patterns.some((re) => re.test(cleanDesc))) {
          return {
            category: rule.category,
            method: 'type-mapping',
            confidence: 'medium',
            rule: `Descriptor fallback (${rule.label})`,
          };
        }
      }
    }
    return {
      category: 'Other / Unclassified',
      method: 'unclassified',
      confidence: 'medium',
      rule: 'No category pattern matched original complaint type',
    };
  }

  // Type unavailable/blank, try descriptor text with keyword rules
  if (cleanDesc) {
    let bestMatch: { rule: RuleDef; hits: number } | null = null;
    for (const rule of CLASSIFICATION_RULES) {
      const hits = rule.patterns.filter((re) => re.test(cleanDesc)).length;
      if (hits > 0 && (!bestMatch || hits > bestMatch.hits)) {
        bestMatch = { rule, hits };
      }
    }
    if (bestMatch) {
      return {
        category: bestMatch.hits >= 2 ? bestMatch.rule.category : bestMatch.rule.category,
        method: 'keyword-rule',
        confidence: bestMatch.hits >= 2 ? 'high' : 'medium',
        rule: `Keyword rule: ${bestMatch.rule.label}`,
      };
    }
    return {
      category: 'Needs Review',
      method: 'keyword-rule',
      confidence: 'low',
      rule: 'Descriptive text did not match known rules',
    };
  }

  return {
    category: 'Needs Review',
    method: 'unclassified',
    confidence: 'low',
    rule: 'Missing complaint type and descriptive text',
  };
}

export function buildMappingInspection(
  records: ServiceRecord[]
): ClassificationMappingInspection[] {
  const map = new Map<string, ClassificationMappingInspection>();
  for (const r of records) {
    const orig = r.complaintTypeRaw || (r.descriptorRaw ? `[Descriptor] ${r.descriptorRaw}` : '(Missing Value)');
    const key = `${orig}||${r.category}||${r.classificationMethod}`;
    const existing = map.get(key);
    if (existing) {
      existing.count++;
    } else {
      map.set(key, {
        originalType: orig,
        broadCategory: r.category,
        method: r.classificationMethod,
        confidence: r.classificationConfidence,
        rule: r.classificationRule,
        count: 1,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}
