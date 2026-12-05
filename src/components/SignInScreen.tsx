import React from 'react';
import {
  Factory,
  ShieldCheck,
  FileSpreadsheet,
  Boxes,
  ArrowRight,
  BarChart3,
} from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => void;
  error: string | null;
}

export function SignInScreen({ onSignIn, error }: SignInScreenProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/40 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Product Overview */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-between shadow-sm">
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-md bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-xs font-bold flex items-center justify-center shadow-sm">
                KS
              </span>
              <span className="text-sm font-semibold text-slate-900">
                Kaveri Traditional Snacks Pvt Ltd
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Order-to-Audit Manufacturing ERP
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                End-to-end operational control for South Indian snacks manufacturing—connecting raw material purchases, BOM variance tracking, finished stock validation, GST invoicing, and financial audit reports.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              <div className="p-4 bg-amber-50/60 border border-amber-200/80 rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Factory className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Production Variance</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Track planned BOM vs actual issuance with automated ±3% variance alerts and batch costing.
                </p>
              </div>

              <div className="p-4 bg-emerald-50/60 border border-emerald-200/80 rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Boxes className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Stock Movement Ledger</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Reference-linked audit trail across opening balances, purchases, production, wastage, and dispatch.
                </p>
              </div>

              <div className="p-4 bg-blue-50/60 border border-blue-200/80 rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>GST Billing &amp; PDF</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Automatic CGST + SGST (Tamil Nadu) and IGST (Interstate) invoices with downloadable PDFs.
                </p>
              </div>

              <div className="p-4 bg-violet-50/60 border border-violet-200/80 rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <BarChart3 className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>6 Audit Reports</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Sales register, closing stock valuation, production variance, GST summary, payments &amp; cost/packet.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>Madurai Facility · Tamil Nadu</span>
            <span aria-hidden="true">·</span>
            <span>Real-time Cloud Firestore Persistence</span>
          </div>
        </div>

        {/* Right: Sign-In Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-center shadow-sm space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600">
              <ShieldCheck className="w-4 h-4" />
              <span>Authenticated ERP Workspace</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Sign in to Continue
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Access your isolated Firestore workspace to run the benchmark scenario or manage live orders and batches.
            </p>
          </div>

          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50/60 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            className="erp-btn-primary w-full py-3 text-sm"
          >
            <span>Sign in with Google</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-500">
            <div className="font-medium text-slate-700">
              Includes One-Click Benchmark Scenario
            </div>
            <p className="leading-relaxed">
              Pre-configured with Murukku 200g BOM, 60 kg flour purchase, Batch #1 variance audit, Retailer A GST invoice, and Distributor B stock shortage check.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
