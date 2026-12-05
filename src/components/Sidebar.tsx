import React from 'react';
import {
  LayoutDashboard,
  Database,
  Factory,
  Boxes,
  FileText,
  BarChart3,
  X,
} from 'lucide-react';
import { ErpModuleId, WorkspaceConfig } from '../types/erp';

interface SidebarProps {
  activeModule: ErpModuleId;
  onSelectModule: (mod: ErpModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  varianceAlertCount: number;
  insufficientOrderCount: number;
  workspace: WorkspaceConfig | null;
}

const NAV_GROUPS: {
  label: string;
  items: {
    id: ErpModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }[];
}[] = [
  {
    label: 'Overview & Setup',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, iconColor: 'text-blue-600' },
      { id: 'master-data', label: 'Master Data', icon: Database, iconColor: 'text-indigo-600' },
    ],
  },
  {
    label: 'Operations & Stock',
    items: [
      { id: 'production', label: 'Production', icon: Factory, iconColor: 'text-amber-600' },
      { id: 'inventory', label: 'Inventory', icon: Boxes, iconColor: 'text-teal-600' },
    ],
  },
  {
    label: 'Commercial & Audit',
    items: [
      { id: 'sales-billing', label: 'Sales & Billing', icon: FileText, iconColor: 'text-emerald-600' },
      { id: 'reports', label: 'Reports', icon: BarChart3, iconColor: 'text-violet-600' },
    ],
  },
];

export function Sidebar({
  activeModule,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
  varianceAlertCount,
  insufficientOrderCount,
  workspace,
}: SidebarProps) {
  const companyName = workspace?.companyName || 'Kaveri Traditional Snacks';
  const companyState = workspace?.companyState || 'Tamil Nadu';
  const companyGstin = workspace?.companyGstin || '33AAACK9845M1Z8';

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectModule('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="w-7 h-7 rounded-md bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm">
            KS
          </span>
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Kaveri Snacks ERP
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto" aria-label="ERP Modules">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-medium text-slate-400">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              const alertNum =
                item.id === 'production'
                  ? varianceAlertCount
                  : item.id === 'sales-billing'
                  ? insufficientOrderCount
                  : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectModule(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border border-blue-200/80 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-600' : item.iconColor
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {alertNum > 0 && (
                    <span
                      className={`text-xs font-mono-num font-bold ${
                        item.id === 'sales-billing' ? 'text-rose-600' : 'text-amber-600'
                      }`}
                    >
                      {alertNum}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-gradient-to-br from-slate-50 to-blue-50/50 text-xs text-slate-500 space-y-1">
        <div className="font-semibold text-slate-800 truncate">{companyName}</div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span>{companyState}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num text-blue-700 font-medium">{companyGstin}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
