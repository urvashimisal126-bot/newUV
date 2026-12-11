import React, { useMemo, useState } from 'react';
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
  Info,
  Layers,
  Menu,
  Scale,
  Table2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useReview } from '../context/ReviewContext';
import type { PageId } from '../types/dataset';

interface NavGroup {
  label: string;
  items: { id: PageId; title: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'OVERVIEW',
    items: [{ id: 'dashboard', title: 'Dashboard', icon: BarChart3 }],
  },
  {
    label: 'ANALYTICS',
    items: [
      { id: 'boroughs', title: 'Borough Comparison', icon: Scale },
      { id: 'classification', title: 'Complaint Analysis', icon: Layers },
      { id: 'aging', title: 'Aging Requests', icon: Clock },
    ],
  },
  {
    label: 'OPERATIONS',
    items: [
      { id: 'evidence', title: 'Evidence Explorer', icon: Table2 },
      { id: 'priority', title: 'Priority Review', icon: CheckSquare },
      { id: 'handoff', title: 'Shift Handoff', icon: FileText },
    ],
  },
  {
    label: 'DATA',
    items: [{ id: 'upload', title: 'Upload Dataset', icon: UploadCloud }],
  },
];

const PAGE_TITLES: Record<PageId, { section: string; title: string }> = {
  welcome: { section: 'Overview', title: 'Platform Scope & Guide' },
  dashboard: { section: 'Overview', title: 'Dashboard' },
  boroughs: { section: 'Analytics', title: 'Fair Borough Comparison' },
  classification: { section: 'Analytics', title: 'Complaint Analysis' },
  aging: { section: 'Analytics', title: 'Aging Requests' },
  evidence: { section: 'Operations', title: 'Evidence Explorer' },
  priority: { section: 'Operations', title: 'Priority Review' },
  handoff: { section: 'Operations', title: 'Shift Handoff Report' },
  upload: { section: 'Data', title: 'Upload Dataset' },
  validation: { section: 'Data', title: 'Column Mapping & Validation' },
};

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const { activePage, setActivePage, report, filteredRecords, records } = useReview();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const notifications = useMemo(() => {
    if (!report) return [];
    return [...report.warnings, ...report.featureAvailability.reasons];
  }, [report]);

  const isNavActive = (id: PageId) =>
    activePage === id || (id === 'upload' && activePage === 'validation');

  const renderNav = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav aria-label="Primary sections" className="px-3 py-4 space-y-5 overflow-y-auto flex-1">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="space-y-1">
          {!isCollapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400/90">
              {group.label}
            </div>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                title={isCollapsed ? item.title : undefined}
                onClick={() => {
                  setActivePage(item.id);
                  onNavigate?.();
                }}
                aria-current={active ? 'page' : undefined}
                className={`group relative w-full flex items-center ${
                  isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                } py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 cursor-pointer focus-ring text-left ${
                  active
                    ? 'bg-[#4263EB] text-white shadow-[0_4px_14px_rgba(66,99,235,0.35)]'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                    active ? 'text-white' : 'text-slate-400 group-hover:text-[#67D5E5]'
                  }`}
                />
                {!isCollapsed && <span className="truncate">{item.title}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const pageMeta = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen flex bg-[#F5F7FC] text-[#101B35]">
      {/* Desktop Dark Navy Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[#101B35] text-white border-r border-white/10 z-30 transition-[width] duration-200 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        <div
          className={`h-16 px-4 border-b border-white/10 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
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

        <div className="p-3 border-t border-white/10 text-[11px] text-slate-300 space-y-2 shrink-0">
          {!collapsed && (
            <div className="px-2 py-2 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="font-medium text-white truncate">
                {report ? report.fileName : 'No dataset loaded'}
              </div>
              <div className="font-mono tabular-nums text-[10px] text-slate-400">
                {report
                  ? `${report.validRecords.toLocaleString()} valid · ${report.distinctDays.length} day(s)`
                  : 'Ready for CSV / Excel'}
              </div>
            </div>
          )}
          <button
            type="button"
            title="Platform Scope & Guide"
            onClick={() => setActivePage('welcome')}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'gap-2 px-3'
            } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activePage === 'welcome'
                ? 'bg-white/15 text-white'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Info className="w-3.5 h-3.5 text-[#67D5E5] shrink-0" />
            {!collapsed && <span className="truncate">Dataset Scope &amp; Guide</span>}
          </button>
        </div>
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
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setActivePage('welcome');
                  setMobileOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <Info className="w-3.5 h-3.5 text-[#67D5E5]" />
                <span>Dataset Scope &amp; Guide</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E7EAF2] px-4 md:px-7 flex items-center justify-between gap-4">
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
                {pageMeta.section}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-display font-semibold text-[#101B35] truncate">
                {pageMeta.title}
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

            <button
              type="button"
              onClick={() => setActivePage('upload')}
              className="px-3.5 py-2 text-xs font-semibold text-[#101B35] bg-white border border-[#E7EAF2] hover:bg-slate-50 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring"
            >
              Upload New Dataset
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
