import React from 'react';
import { Menu, RotateCcw, LogOut } from 'lucide-react';
import { ErpModuleId } from '../types/erp';

interface TopBarProps {
  activeModule: ErpModuleId;
  userEmail: string | null;
  seeding: boolean;
  onOpenMobileNav: () => void;
  onSeedBenchmark: () => void;
  onSignOut: () => void;
}

const MODULE_META: Record<ErpModuleId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Operations Dashboard',
    subtitle: 'Sales, inventory balances, variance alerts, and collections',
  },
  'master-data': {
    title: 'Master Data & BOM',
    subtitle: 'Products, raw materials, customers, and batch recipes',
  },
  production: {
    title: 'Production & Variance',
    subtitle: 'Standard BOM vs actual issuance, wastage, and batch costing',
  },
  inventory: {
    title: 'Inventory & Stock Ledger',
    subtitle: 'Material purchases, closing balances, and movement audit trail',
  },
  'sales-billing': {
    title: 'Sales Orders & GST Billing',
    subtitle: 'Stock validation, admin dispatch, CGST/SGST/IGST & receipts',
  },
  reports: {
    title: 'Audit & Financial Reports',
    subtitle: 'Sales, stock, production, GST summary, payments & unit cost',
  },
};

export function TopBar({
  activeModule,
  userEmail,
  seeding,
  onOpenMobileNav,
  onSeedBenchmark,
  onSignOut,
}: TopBarProps) {
  const meta = MODULE_META[activeModule];

  return (
    <header className="h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-blue-600 font-medium hidden sm:inline whitespace-nowrap">
              Order-to-Audit
            </span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {meta.title}
            </h1>
          </div>
          <p className="hidden md:block text-xs text-slate-500 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onSeedBenchmark}
          disabled={seeding}
          className="erp-btn-primary text-xs py-1.5 px-3.5"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
          <span>{seeding ? 'Loading Benchmark...' : 'Load Benchmark Data'}</span>
        </button>

        {userEmail && (
          <div className="hidden xl:flex items-center pl-2.5 border-l border-slate-200 text-xs text-slate-600">
            <span className="max-w-[180px] truncate">{userEmail}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="erp-btn-secondary text-xs py-1.5 px-3"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
