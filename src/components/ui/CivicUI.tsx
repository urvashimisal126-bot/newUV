import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Construction,
  Database,
  Droplets,
  HelpCircle,
  Layers,
  Leaf,
  Lightbulb,
  Shield,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  Volume2,
} from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import type { AgeBucket, BroadCategory, NormalizedStatus } from '../../types/dataset';

export function useCountUp(target: number, durationMs = 450): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !Number.isFinite(target)) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const startVal = prevRef.current;
    const delta = target - startVal;
    if (Math.abs(delta) < 0.001) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + delta * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  suffix = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
}) {
  const animated = useCountUp(value);
  const formatted =
    decimals > 0
      ? animated.toFixed(decimals)
      : Math.round(animated).toLocaleString();
  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}

const PENDING_STATUS_TERMS = new Set([
  'in progress',
  'pending',
  'assigned',
  'started',
  'escalated',
  'reopened',
  'under review',
]);

export function StatusBadge({
  statusRaw,
  statusGroup,
}: {
  statusRaw: string;
  statusGroup: NormalizedStatus;
}) {
  const clean = statusRaw.trim().toLowerCase();
  if (statusGroup === 'closed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>{statusRaw}</span>
      </span>
    );
  }
  if (statusGroup === 'open') {
    if (PENDING_STATUS_TERMS.has(clean)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-800 border border-indigo-200 whitespace-nowrap">
          <Clock className="w-3 h-3 text-[#4263EB] shrink-0" />
          <span>{statusRaw}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
        <span>{statusRaw}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
      <HelpCircle className="w-3 h-3 text-slate-500 shrink-0" />
      <span>{statusRaw}</span>
    </span>
  );
}

export function formatAgeBucketLabel(bucket: AgeBucket): string {
  return bucket === 'More than 30 days' ? '30+ days' : bucket;
}

export function AgeBadge({
  bucket,
  ageDays,
}: {
  bucket: AgeBucket;
  ageDays?: number;
}) {
  const label = formatAgeBucketLabel(bucket);
  const style =
    bucket === 'More than 30 days'
      ? 'bg-red-50 text-red-800 border-red-200'
      : bucket === '15-30 days'
      ? 'bg-orange-50 text-orange-800 border-orange-200'
      : bucket === '8-14 days'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : bucket === '3-7 days'
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${style}`}
    >
      <Clock className="w-3 h-3 shrink-0 opacity-80" />
      <span>
        {ageDays !== undefined ? `${ageDays.toFixed(1)}d · ${label}` : label}
      </span>
    </span>
  );
}

export interface CategoryVisualMeta {
  icon: React.ComponentType<{ className?: string }>;
  chartColor: string;
  badgeClass: string;
  iconBgClass: string;
}

const CATEGORY_META: Record<BroadCategory, CategoryVisualMeta> = {
  'Sanitation and Garbage': {
    icon: Trash2,
    chartColor: '#14B8A6',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    iconBgClass: 'bg-teal-50 text-teal-700',
  },
  'Water and Plumbing': {
    icon: Droplets,
    chartColor: '#0EA5E9',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    iconBgClass: 'bg-sky-50 text-sky-700',
  },
  'Road and Infrastructure': {
    icon: Construction,
    chartColor: '#F59E0B',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    iconBgClass: 'bg-amber-50 text-amber-700',
  },
  'Noise Complaints': {
    icon: Volume2,
    chartColor: '#4263EB',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    iconBgClass: 'bg-indigo-50 text-[#4263EB]',
  },
  'Streetlight and Electrical': {
    icon: Lightbulb,
    chartColor: '#EAB308',
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    iconBgClass: 'bg-yellow-50 text-yellow-700',
  },
  'Public Safety': {
    icon: Shield,
    chartColor: '#EF4444',
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
    iconBgClass: 'bg-red-50 text-red-700',
  },
  'Environmental Issues': {
    icon: Leaf,
    chartColor: '#10B981',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    iconBgClass: 'bg-emerald-50 text-emerald-700',
  },
  'Housing and Building Issues': {
    icon: Building2,
    chartColor: '#5B8DEF',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    iconBgClass: 'bg-blue-50 text-[#4263EB]',
  },
  'Parking and Traffic': {
    icon: Car,
    chartColor: '#6366F1',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    iconBgClass: 'bg-indigo-50 text-indigo-700',
  },
  'Other / Unclassified': {
    icon: Layers,
    chartColor: '#64748B',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    iconBgClass: 'bg-slate-100 text-slate-600',
  },
  'Needs Review': {
    icon: AlertTriangle,
    chartColor: '#EA580C',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    iconBgClass: 'bg-orange-50 text-orange-700',
  },
  Unavailable: {
    icon: Database,
    chartColor: '#94A3B8',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    iconBgClass: 'bg-slate-100 text-slate-500',
  },
};

export function getCategoryMeta(category: BroadCategory): CategoryVisualMeta {
  return CATEGORY_META[category] || CATEGORY_META['Other / Unclassified'];
}

export function CategoryBadge({ category }: { category: BroadCategory }) {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${meta.badgeClass}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{category}</span>
    </span>
  );
}

export function DataSectionSwitcher() {
  const { activePage, setActivePage, report } = useReview();
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E7EAF2] shadow-[0_1px_2px_rgba(16,27,53,0.03)]">
      <button
        type="button"
        onClick={() => setActivePage('upload')}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          activePage === 'upload'
            ? 'bg-[#101B35] text-white'
            : 'text-slate-600 hover:text-[#101B35] hover:bg-slate-50'
        }`}
      >
        <UploadCloud className="w-3.5 h-3.5" />
        <span>Upload Dataset</span>
      </button>
      <button
        type="button"
        disabled={!report}
        onClick={() => setActivePage('validation')}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
          activePage === 'validation'
            ? 'bg-[#101B35] text-white'
            : 'text-slate-600 hover:text-[#101B35] hover:bg-slate-50'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Column Mapping &amp; Validation</span>
      </button>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading analytics workspace">
      <div className="h-24 rounded-2xl bg-white border border-[#E7EAF2] p-5 flex items-center justify-between">
        <div className="space-y-2.5 w-64">
          <div className="h-5 bg-slate-200 rounded w-3/4" />
          <div className="h-3.5 bg-slate-100 rounded w-full" />
        </div>
        <div className="h-9 w-36 bg-slate-200 rounded-lg" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-white border border-[#E7EAF2] p-4 space-y-3">
            <div className="h-3 bg-slate-100 rounded w-1/2" />
            <div className="h-7 bg-slate-200 rounded w-2/3" />
            <div className="h-3 bg-slate-100 rounded w-3/4" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-80 rounded-xl bg-white border border-[#E7EAF2]" />
        <div className="lg:col-span-5 h-80 rounded-xl bg-white border border-[#E7EAF2]" />
      </div>
    </div>
  );
}
