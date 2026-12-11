import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  Menu,
  Moon,
  Scale,
  Sun,
  Table2,
  UploadCloud,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useReview } from '../context/ReviewContext';
import { formatBoroughLabel } from '../lib/analytics';
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from '../lib/speech';
import type { PageId } from '../types/dataset';

const NAV_GROUPS: Array<{
  label: string;
  labelHi: string;
  items: { id: PageId; title: string; titleHi: string; icon: React.ComponentType<{ className?: string }> }[];
}> = [
  {
    label: 'OVERVIEW',
    labelHi: 'MUKHYA JANKARI',
    items: [{ id: 'dashboard', title: 'Dashboard', titleHi: 'Dashboard', icon: BarChart3 }],
  },
  {
    label: 'ANALYTICS',
    labelHi: 'VISHLESHAN',
    items: [
      { id: 'boroughs', title: 'Borough Comparison', titleHi: 'Borough Tulna', icon: Scale },
      { id: 'classification', title: 'Complaint Analysis', titleHi: 'Complaint Analysis', icon: Layers },
      { id: 'aging', title: 'Aging Requests', titleHi: 'Purani Requests', icon: Clock },
    ],
  },
  {
    label: 'OPERATIONS',
    labelHi: 'KAARYAWAHI',
    items: [
      { id: 'evidence', title: 'Evidence Explorer', titleHi: 'Records Explorer', icon: Table2 },
      { id: 'priority', title: 'Priority Review', titleHi: 'Priority Jaanch', icon: CheckSquare },
      { id: 'handoff', title: 'Shift Handoff', titleHi: 'Shift Handoff', icon: FileText },
    ],
  },
  {
    label: 'DATA',
    labelHi: 'DATA',
    items: [{ id: 'upload', title: 'Upload Dataset', titleHi: 'Dataset Upload', icon: UploadCloud }],
  },
];

const PAGE_TITLES: Record<PageId, { section: string; sectionHi: string; title: string; titleHi: string }> = {
  welcome: { section: 'Overview', sectionHi: 'Overview', title: 'Platform Scope & Guide', titleHi: 'Platform Guide' },
  dashboard: { section: 'Overview', sectionHi: 'Overview', title: 'Dashboard', titleHi: 'Dashboard' },
  boroughs: { section: 'Analytics', sectionHi: 'Analytics', title: 'Fair Borough Comparison', titleHi: 'Borough Tulna' },
  classification: { section: 'Analytics', sectionHi: 'Analytics', title: 'Complaint Analysis', titleHi: 'Complaint Analysis' },
  aging: { section: 'Analytics', sectionHi: 'Analytics', title: 'Aging Requests', titleHi: 'Purani Requests' },
  evidence: { section: 'Operations', sectionHi: 'Operations', title: 'Evidence Explorer', titleHi: 'Records Explorer' },
  priority: { section: 'Operations', sectionHi: 'Operations', title: 'Priority Review', titleHi: 'Priority Jaanch' },
  handoff: { section: 'Operations', sectionHi: 'Operations', title: 'Shift Handoff Report', titleHi: 'Shift Handoff Report' },
  upload: { section: 'Data', sectionHi: 'Data', title: 'Upload Dataset', titleHi: 'Dataset Upload' },
  validation: { section: 'Data', sectionHi: 'Data', title: 'Column Mapping & Validation', titleHi: 'Column Mapping & Jaanch' },
};

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const {
    activePage,
    setActivePage,
    report,
    filteredRecords,
    records,
    boroughRows,
    categoryRows,
    agedRecords,
    recommendations,
    showToast,
    voiceLanguage,
    setVoiceLanguage,
    theme,
    toggleTheme,
  } = useReview();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
  }, [activePage]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const buildPageVoiceover = useCallback((): string => {
    const title = PAGE_TITLES[activePage].title;
    if (!report) {
      return `You are on ${title}. No dataset is currently loaded. Use Upload Dataset to import a CSV or Excel file.`;
    }

    const openCount = filteredRecords.filter((r) => r.statusGroup === 'open').length;
    const closedCount = filteredRecords.filter((r) => r.statusGroup === 'closed').length;
    const known = openCount + closedCount;
    const openPct = known > 0 ? `${((openCount / known) * 100).toFixed(1)} percent` : 'not available';

    const topBorough = boroughRows[0];
    const highestOpenBorough = [...boroughRows]
      .filter((b) => b.openPct !== null && b.borough !== 'Missing / Unspecified')
      .sort((a, b) => (b.openPct ?? 0) - (a.openPct ?? 0))[0];
    const topCategory = categoryRows[0];
    const oldest = agedRecords[0];

    if (voiceLanguage === 'hinglish') {
      switch (activePage) {
        case 'dashboard':
          return `Aap abhi Dashboard par hain. Kul ${records.length.toLocaleString()} mein se ${filteredRecords.length.toLocaleString()} service requests dikh rahi hain. Ismein ${openCount.toLocaleString()} open aur ${closedCount.toLocaleString()} closed hain, aur open rate ${openPct} hai. ${
            topBorough
              ? `Sabse zyada requests ${formatBoroughLabel(topBorough.borough)} mein hain, kul ${topBorough.totalRequests.toLocaleString()}. `
              : ''
          }${
            highestOpenBorough
              ? `Sabse zyada open rate ${formatBoroughLabel(highestOpenBorough.borough)} mein hai, ${highestOpenBorough.openPct?.toFixed(1)} percent. `
              : ''
          }${topCategory ? `Top category ${topCategory.category} hai jismein ${topCategory.total.toLocaleString()} requests hain. ` : ''}${
            oldest
              ? `Sabse purani open request number ${oldest.record.uniqueId} hai ${formatBoroughLabel(oldest.record.borough)} mein, jo ${oldest.ageDays.toFixed(1)} din se pending hai.`
              : ''
          }`;

        case 'boroughs': {
          const summary = boroughRows
            .slice(0, 5)
            .map(
              (b) =>
                `${formatBoroughLabel(b.borough)} mein ${b.totalRequests.toLocaleString()} requests hain aur ${
                  b.openPct !== null ? `${b.openPct.toFixed(1)} percent open hain` : 'open rate unknown hai'
                }`
            )
            .join('. ');
          return `Fair Borough Comparison. ${summary}.`;
        }

        case 'classification': {
          const cats = categoryRows
            .slice(0, 4)
            .map((c) => `${c.category} mein ${c.total.toLocaleString()} requests aur ${c.openCount.toLocaleString()} open hain`)
            .join('. ');
          return `Complaint Analysis mein kul ${filteredRecords.length.toLocaleString()} requests hain. Top categories: ${cats}.`;
        }

        case 'aging':
          return `Aging Requests. Abhi ${agedRecords.length.toLocaleString()} open requests hain valid timestamps ke saath. ${
            oldest
              ? `Sabse purani open request number ${oldest.record.uniqueId} hai ${formatBoroughLabel(oldest.record.borough)} mein, jo ${oldest.ageDays.toFixed(1)} din se open hai.`
              : ''
          }`;

        case 'evidence':
          return `Evidence Explorer. Yahan ${filteredRecords.length.toLocaleString()} filtered service requests dikh rahi hain inspect aur CSV export ke liye.`;

        case 'priority': {
          const recSummary = recommendations
            .slice(0, 3)
            .map((r) => `${r.title}, jismein ${r.supportingCount.toLocaleString()} records hain`)
            .join('. ');
          return `Priority Review. Kul ${recommendations.length} review rules trigger hui hain. ${recSummary}.`;
        }

        case 'handoff':
          return `Shift Handoff Report. Is view mein ${filteredRecords.length.toLocaleString()} records hain, open rate ${openPct} hai, aur ${recommendations.length} flagged items hain. ${
            highestOpenBorough
              ? `${formatBoroughLabel(highestOpenBorough.borough)} ka open rate sabse zyada hai, ${highestOpenBorough.openPct?.toFixed(1)} percent. `
              : ''
          }${
            oldest
              ? `Sabse purani pending request number ${oldest.record.uniqueId} hai ${formatBoroughLabel(oldest.record.borough)} mein, ${oldest.ageDays.toFixed(1)} din se.`
              : ''
          }`;

        default:
          return `Aap ${title} par hain. Kul ${records.length.toLocaleString()} mein se ${filteredRecords.length.toLocaleString()} records view mein hain.`;
      }
    }

    switch (activePage) {
      case 'dashboard':
        return `${title}. Showing ${filteredRecords.length.toLocaleString()} of ${records.length.toLocaleString()} service requests. ${openCount.toLocaleString()} are open and ${closedCount.toLocaleString()} are closed, with an open rate of ${openPct}. ${
          topBorough
            ? `${formatBoroughLabel(topBorough.borough)} has the highest volume with ${topBorough.totalRequests.toLocaleString()} requests. `
            : ''
        }${
          highestOpenBorough
            ? `${formatBoroughLabel(highestOpenBorough.borough)} has the highest open rate at ${highestOpenBorough.openPct?.toFixed(1)} percent. `
            : ''
        }${topCategory ? `The top category is ${topCategory.category} with ${topCategory.total.toLocaleString()} requests. ` : ''}${
          oldest
            ? `The oldest unresolved request is number ${oldest.record.uniqueId} in ${formatBoroughLabel(oldest.record.borough)}, open for ${oldest.ageDays.toFixed(1)} days.`
            : ''
        }`;

      case 'boroughs': {
        const summary = boroughRows
          .slice(0, 5)
          .map(
            (b) =>
              `${formatBoroughLabel(b.borough)} has ${b.totalRequests.toLocaleString()} requests and ${
                b.openPct !== null ? `${b.openPct.toFixed(1)} percent open` : 'unknown open rate'
              }`
          )
          .join('. ');
        return `Fair Borough Comparison. ${summary}.`;
      }

      case 'classification': {
        const cats = categoryRows
          .slice(0, 4)
          .map((c) => `${c.category} with ${c.total.toLocaleString()} requests and ${c.openCount.toLocaleString()} open`)
          .join('. ');
        return `Complaint Analysis across ${filteredRecords.length.toLocaleString()} requests. Top categories: ${cats}.`;
      }

      case 'aging':
        return `Aging Requests. There are ${agedRecords.length.toLocaleString()} open requests with valid timestamps. ${
          oldest
            ? `The oldest open request is number ${oldest.record.uniqueId} in ${formatBoroughLabel(oldest.record.borough)}, aged ${oldest.ageDays.toFixed(1)} days.`
            : ''
        }`;

      case 'evidence':
        return `Evidence Explorer. Displaying ${filteredRecords.length.toLocaleString()} filtered service request records ready for inspection and CSV export.`;

      case 'priority': {
        const recSummary = recommendations
          .slice(0, 3)
          .map((r) => `${r.title}, affecting ${r.supportingCount.toLocaleString()} records`)
          .join('. ');
        return `Priority Review. ${recommendations.length} deterministic review rules triggered. ${recSummary}.`;
      }

      case 'handoff':
        return `Shift Handoff Report. ${filteredRecords.length.toLocaleString()} records in view, ${openPct} open rate, and ${recommendations.length} flagged review items. ${
          highestOpenBorough
            ? `${formatBoroughLabel(highestOpenBorough.borough)} leads open rate at ${highestOpenBorough.openPct?.toFixed(1)} percent. `
            : ''
        }${
          oldest
            ? `Oldest unresolved request is number ${oldest.record.uniqueId} in ${formatBoroughLabel(oldest.record.borough)} at ${oldest.ageDays.toFixed(1)} days.`
            : ''
        }`;

      default:
        return `${title}. ${filteredRecords.length.toLocaleString()} records in view out of ${records.length.toLocaleString()} total.`;
    }
  }, [activePage, agedRecords, boroughRows, categoryRows, filteredRecords, recommendations, records.length, report, voiceLanguage]);

  const handleToggleVoiceover = () => {
    if (!isSpeechSynthesisSupported()) {
      showToast('Voiceover is not supported in this browser.', 'error');
      return;
    }
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const script = buildPageVoiceover();
    speakText(script, {
      language: voiceLanguage,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const notifications = useMemo(() => {
    if (!report) return [];
    return [...report.warnings, ...report.featureAvailability.reasons];
  }, [report]);

  const isNavActive = (id: PageId) =>
    activePage === id || (id === 'upload' && activePage === 'validation');

  const renderNav = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav
      aria-label="Primary sections"
      className="px-3 py-4 space-y-5 overflow-y-auto flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="space-y-1">
          {!isCollapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400/90">
              {voiceLanguage === 'hinglish' ? group.labelHi : group.label}
            </div>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            const itemTitle = voiceLanguage === 'hinglish' ? item.titleHi : item.title;
            return (
              <button
                key={item.id}
                type="button"
                title={isCollapsed ? itemTitle : undefined}
                onClick={() => {
                  setActivePage(item.id);
                  onNavigate?.();
                }}
                aria-current={active ? 'page' : undefined}
                className={`group relative w-full flex items-center ${isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                  } py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 cursor-pointer focus-ring text-left ${active
                    ? 'bg-[#4263EB] text-white shadow-[0_4px_14px_rgba(66,99,235,0.35)]'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform duration-150 ${active ? 'text-white' : 'text-slate-400 group-hover:text-[#67D5E5]'
                    }`}
                />
                {!isCollapsed && <span className="truncate">{itemTitle}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const pageMeta = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen flex bg-[#F5F7FC] dark:bg-[#0b1326] text-[#101B35] dark:text-slate-100">
      {/* Desktop Dark Navy Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[#101B35] text-white border-r border-white/10 z-30 transition-[width] duration-200 ${collapsed ? 'lg:w-[76px]' : 'lg:w-64'
          }`}
      >
        <div
          className={`h-16 px-4 border-b border-white/10 flex items-center ${collapsed ? 'justify-center' : 'justify-between'
            } shrink-0`}
        >
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            title="311 Priority Review"
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer focus-ring rounded-lg"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4263EB] to-[#14B8A6] text-white flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(66,99,235,0.35)]">
              <Building2 className="w-4.5 h-4.5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-white truncate tracking-tight">
                  311 Priority Review
                </div>
                <div className="text-[11px] text-[#67D5E5] truncate">
                  Civic Intelligence Platform
                </div>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="w-full py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNav(collapsed)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#101B35]/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#101B35] text-white h-full flex flex-col border-r border-white/10 z-10">
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4263EB] to-[#14B8A6] text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-white truncate">
                    311 Priority Review
                  </div>
                  <div className="text-[10px] text-[#67D5E5] truncate">
                    Civic Intelligence Platform
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNav(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
          }`}
      >
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#101B35]/95 backdrop-blur-sm border-b border-[#E7EAF2] dark:border-white/10 px-4 md:px-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-xs md:text-sm">
              <span className="hidden sm:inline text-slate-400 font-medium">
                {voiceLanguage === 'hinglish' ? pageMeta.sectionHi : pageMeta.section}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-display font-semibold text-[#101B35] truncate">
                {voiceLanguage === 'hinglish' ? pageMeta.titleHi : pageMeta.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {report && (
              <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums pr-2">
                <span>
                  {filteredRecords.length.toLocaleString()} / {records.length.toLocaleString()} rows
                </span>
                <span aria-hidden="true">·</span>
                <span>Sampled Extract</span>
              </div>
            )}

            {notifications.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label={`${notifications.length} dataset notices`}
                  aria-expanded={notifOpen}
                  className="relative p-2 rounded-xl border border-[#E7EAF2] bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer focus-ring"
                >
                  <Bell className="w-4 h-4 text-[#101B35]" />
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white font-mono text-[10px] font-semibold flex items-center justify-center">
                    {notifications.length}
                  </span>
                </button>

                {notifOpen && (
                  <div
                    role="region"
                    aria-label="Dataset notices"
                    className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_12px_32px_rgba(16,27,53,0.14)] p-4 space-y-3 z-40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-semibold text-[#101B35]">
                        Dataset Quality Notices ({notifications.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Close notices"
                        className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <ul className="space-y-2 max-h-60 overflow-y-auto">
                      {notifications.map((msg, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-950"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                          <span>{msg}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        setActivePage('validation');
                      }}
                      className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-[#4263EB] bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
                    >
                      Inspect Column Mapping &amp; Validation
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="inline-flex p-0.5 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2] shrink-0">
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeaking(false);
                  setVoiceLanguage('en');
                }}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  voiceLanguage === 'en'
                    ? 'bg-white text-[#101B35] shadow-xs'
                    : 'text-slate-500 hover:text-[#101B35]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeaking(false);
                  setVoiceLanguage('hinglish');
                }}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  voiceLanguage === 'hinglish'
                    ? 'bg-white text-[#101B35] shadow-xs'
                    : 'text-slate-500 hover:text-[#101B35]'
                }`}
              >
                Hinglish
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Day mode' : 'Switch to Night mode'}
              title={theme === 'dark' ? 'Switch to Day mode' : 'Switch to Night mode'}
              className="p-2 rounded-xl border border-[#E7EAF2] dark:border-white/15 bg-white dark:bg-white/10 hover:bg-slate-50 dark:hover:bg-white/15 text-[#101B35] dark:text-amber-300 transition-colors cursor-pointer focus-ring shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#4263EB]" />}
            </button>

            <button
              type="button"
              onClick={handleToggleVoiceover}
              aria-pressed={speaking}
              title={speaking ? 'Stop page voiceover' : 'Listen to page summary'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring border ${
                speaking
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-[#101B35] border-[#E7EAF2] hover:bg-slate-50'
              }`}
            >
              {speaking ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#4263EB]" />
              )}
              <span className="hidden sm:inline">
                {speaking
                  ? voiceLanguage === 'hinglish'
                    ? 'Roko'
                    : 'Stop Audio'
                  : voiceLanguage === 'hinglish'
                    ? 'Sunao'
                    : 'Listen'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActivePage('upload')}
              className="px-3.5 py-2 text-xs font-semibold text-[#101B35] bg-white border border-[#E7EAF2] hover:bg-slate-50 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring"
            >
              {voiceLanguage === 'hinglish' ? 'Naya Dataset Upload' : 'Upload New Dataset'}
            </button>

            <button
              type="button"
              onClick={() => setActivePage('handoff')}
              className="hidden sm:inline-flex px-3.5 py-2 text-xs font-semibold text-white bg-[#4263EB] hover:bg-[#3654D1] rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring shadow-[0_2px_8px_rgba(66,99,235,0.28)]"
            >
              Shift Handoff
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 md:px-7 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
