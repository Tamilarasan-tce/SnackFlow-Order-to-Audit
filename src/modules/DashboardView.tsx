import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  IndianRupee,
  Package,
  RotateCcw,
  Search,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { ErpDataset } from '../hooks/useErpData';
import { ErpModuleId } from '../types/erp';
import { formatINR, formatNumber, todayISO } from '../utils/math';

interface DashboardViewProps {
  data: ErpDataset;
  seeding: boolean;
  onSeedBenchmark: () => void;
  onNavigate: (mod: ErpModuleId) => void;
}

export function DashboardView({
  data,
  seeding,
  onSeedBenchmark,
  onNavigate,
}: DashboardViewProps) {
  const {
    products,
    materials,
    salesOrders,
    invoices,
    productionRuns,
    purchases,
    loading,
  } = data;

  const [stockSearch, setStockSearch] = useState('');
  const [showAuditMatrix, setShowAuditMatrix] = useState(true);

  const today = todayISO();
  const totalSales = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalOutstanding = invoices.reduce(
    (sum, inv) => sum + inv.outstandingAmount,
    0
  );
  const todaysOrders = salesOrders.filter((o) => o.orderDate === today);
  const todaysOrderValue = todaysOrders.reduce(
    (sum, o) => sum + o.totalAmount,
    0
  );

  const rawMaterials = materials.filter((m) => m.category === 'raw_material');
  const packagingItems = materials.filter((m) => m.category === 'packaging');
  const totalFinishedPackets = products.reduce(
    (sum, p) => sum + p.currentStock,
    0
  );
  const varianceAlerts = productionRuns.filter((r) => r.hasVarianceAlert);
  const insufficientOrders = salesOrders.filter(
    (o) => o.status === 'insufficient_stock'
  );

  const murukkuProduct = products.find((p) =>
    p.name.toLowerCase().includes('murukku')
  );
  const flourMat = materials.find((m) =>
    m.name.toLowerCase().includes('flour')
  );
  const oilMat = materials.find((m) => m.name.toLowerCase().includes('oil'));
  const pouchMat = materials.find((m) =>
    m.name.toLowerCase().includes('pouch')
  );

  const retailerAInv = invoices.find((i) =>
    i.customerName.toLowerCase().includes('retailer a')
  );
  const distBOrder = salesOrders.find((o) =>
    o.customerName.toLowerCase().includes('distributor b')
  );
  const latestRun = productionRuns[0];
  const oilUsage = latestRun?.materialsUsed.find((m) =>
    m.materialName.toLowerCase().includes('oil')
  );

  const filteredStockRows = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    const combined = [
      ...rawMaterials.map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        categoryLabel: 'Raw Material',
        opening: m.openingStock,
        current: m.currentStock,
        unit: m.unit,
        low: m.currentStock <= m.reorderLevel,
      })),
      ...packagingItems.map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        categoryLabel: 'Packaging',
        opening: m.openingStock,
        current: m.currentStock,
        unit: m.unit,
        low: m.currentStock <= m.reorderLevel,
      })),
      ...products.map((p) => ({
        id: p.id,
        code: p.sku,
        name: p.name,
        categoryLabel: 'Finished Good',
        opening: p.openingStock,
        current: p.currentStock,
        unit: p.unit,
        low: p.currentStock === 0,
      })),
    ];
    if (!q) return combined;
    return combined.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.categoryLabel.toLowerCase().includes(q)
    );
  }, [rawMaterials, packagingItems, products, stockSearch]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 bg-white border border-slate-200 rounded-lg p-5 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (products.length === 0 && materials.length === 0) {
    return (
      <div className="erp-card p-8 max-w-2xl mx-auto mt-6 space-y-5">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            Workspace Ready for Setup
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            No products, materials, or transactions exist in your Firestore workspace yet. Load the complete South Indian snacks benchmark scenario (Murukku 200g, 60 kg flour purchase, Batch #1 with +5% oil &amp; -6% yield variance, Retailer A GST invoice, and Distributor B stock check) or start adding master records manually.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSeedBenchmark}
            disabled={seeding}
            className="erp-btn-primary py-2.5 px-4 text-sm"
          >
            <RotateCcw className={`w-4 h-4 ${seeding ? 'animate-spin' : ''}`} />
            <span>{seeding ? 'Seeding Benchmark Data...' : 'Initialize Benchmark Dataset'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('master-data')}
            className="erp-btn-secondary py-2.5 px-4 text-sm"
          >
            <span>Open Master Data</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const salesChartData = salesOrders.map((o) => {
    const linkedInv = invoices.find((inv) => inv.orderId === o.id);
    return {
      name: o.customerName,
      OrderValue: o.totalAmount,
      Invoiced: linkedInv ? linkedInv.totalAmount : 0,
      Collected: linkedInv ? linkedInv.paidAmount : 0,
    };
  });

  const productionChartData = latestRun
    ? latestRun.materialsUsed
        .filter((m) => m.category === 'raw_material')
        .map((m) => ({
          material: m.materialName.split('(')[0].trim(),
          Planned: m.plannedQty,
          Actual: m.actualQty,
        }))
    : [];

  const pipelineSteps: {
    step: string;
    title: string;
    metric: string;
    target: ErpModuleId;
    cardCls: string;
    titleCls: string;
  }[] = [
    {
      step: '01',
      title: 'Master & BOM',
      metric: `${products.length} SKUs · ${materials.length} Materials`,
      target: 'master-data',
      cardCls: 'bg-indigo-50/50 border-indigo-200/80 hover:border-indigo-400',
      titleCls: 'text-indigo-700',
    },
    {
      step: '02',
      title: 'Purchases',
      metric: `${purchases.length} Inward GRN`,
      target: 'inventory',
      cardCls: 'bg-sky-50/50 border-sky-200/80 hover:border-sky-400',
      titleCls: 'text-sky-700',
    },
    {
      step: '03',
      title: 'Production',
      metric: `${productionRuns.length} Batch · ${varianceAlerts.length} Alert`,
      target: 'production',
      cardCls: 'bg-amber-50/50 border-amber-200/80 hover:border-amber-400',
      titleCls: 'text-amber-700',
    },
    {
      step: '04',
      title: 'Sales & GST',
      metric: `${salesOrders.length} Orders · ${invoices.length} Invoices`,
      target: 'sales-billing',
      cardCls: 'bg-blue-50/50 border-blue-200/80 hover:border-blue-400',
      titleCls: 'text-blue-700',
    },
    {
      step: '05',
      title: 'Audit Reports',
      metric: '6 Financial & Stock Views',
      target: 'reports',
      cardCls: 'bg-emerald-50/50 border-emerald-200/80 hover:border-emerald-400',
      titleCls: 'text-emerald-700',
    },
  ];

  const benchmarkChecks = [
    {
      label: 'Flour Closing Stock',
      expected: '120 kg',
      actual: flourMat ? `${formatNumber(flourMat.currentStock)} kg` : '—',
      pass: flourMat ? flourMat.currentStock === 120 : false,
    },
    {
      label: 'Cooking Oil Closing Stock',
      expected: '19.5 litres',
      actual: oilMat ? `${formatNumber(oilMat.currentStock)} litres` : '—',
      pass: oilMat ? oilMat.currentStock === 19.5 : false,
    },
    {
      label: 'Pouches Closing Stock',
      expected: '306 pcs',
      actual: pouchMat ? `${formatNumber(pouchMat.currentStock)} pcs` : '—',
      pass: pouchMat ? pouchMat.currentStock === 306 : false,
    },
    {
      label: 'Finished Murukku After Dispatch',
      expected: '88 packets',
      actual: murukkuProduct ? `${formatNumber(murukkuProduct.currentStock)} packets` : '—',
      pass: murukkuProduct ? murukkuProduct.currentStock === 88 : false,
    },
    {
      label: 'Batch #1 Yield Variance',
      expected: '-6%',
      actual: latestRun ? `${latestRun.yieldVariancePct}%` : '—',
      pass: latestRun ? latestRun.yieldVariancePct === -6 : false,
    },
    {
      label: 'Oil Consumption Variance',
      expected: '+5%',
      actual: oilUsage
        ? `${oilUsage.variancePct > 0 ? '+' : ''}${oilUsage.variancePct}%`
        : '—',
      pass: oilUsage ? oilUsage.variancePct === 5 : false,
    },
    {
      label: 'Retailer A Invoice & Balance',
      expected: '₹7,875 / ₹3,875 due',
      actual: retailerAInv
        ? `${formatINR(retailerAInv.totalAmount)} / ${formatINR(retailerAInv.outstandingAmount)} due`
        : '—',
      pass: retailerAInv
        ? retailerAInv.totalAmount === 7875 &&
          retailerAInv.outstandingAmount === 3875
        : false,
    },
    {
      label: 'Distributor B Shortage',
      expected: '32 packets',
      actual: distBOrder ? `${formatNumber(distBOrder.shortageQty)} packets` : '—',
      pass: distBOrder ? distBOrder.shortageQty === 32 : false,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Order-to-Audit Pipeline Navigation Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {pipelineSteps.map((s) => (
          <button
            key={s.step}
            type="button"
            onClick={() => onNavigate(s.target)}
            className={`rounded-lg border p-3.5 text-left group flex flex-col justify-between gap-2 transition-all shadow-xs hover:shadow-md ${s.cardCls}`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-mono-num font-semibold ${s.titleCls}`}>
                {s.step}. {s.title}
              </span>
              <ArrowRight className={`w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all ${s.titleCls}`} />
            </div>
            <div className="text-xs text-slate-600 font-medium truncate">
              {s.metric}
            </div>
          </button>
        ))}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="erp-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Total Billed Sales (incl. GST)
            </span>
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono-num">
            {formatINR(totalSales)}
          </div>
          <div className="text-xs text-blue-700 font-medium">
            {invoices.length} GST invoice{invoices.length === 1 ? '' : 's'} issued
          </div>
        </div>

        <div className="erp-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Today&apos;s Orders
            </span>
            <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono-num">
            {todaysOrders.length} orders · {formatINR(todaysOrderValue)}
          </div>
          <div className="text-xs text-slate-500">
            {insufficientOrders.length > 0 ? (
              <span className="text-rose-600 font-medium">
                {insufficientOrders.length} order held for stock shortage
              </span>
            ) : (
              <span className="text-emerald-600 font-medium">
                All active orders covered by stock
              </span>
            )}
          </div>
        </div>

        <div className="erp-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Outstanding Receivables
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-amber-700 font-mono-num">
            {formatINR(totalOutstanding)}
          </div>
          <div className="text-xs text-slate-500">
            Collected:{' '}
            <span className="font-mono-num font-semibold text-emerald-600">
              {formatINR(totalSales - totalOutstanding)}
            </span>
          </div>
        </div>

        <div className="erp-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Raw Material &amp; Packaging Stock
            </span>
            <span className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
              <Boxes className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono-num">
            {flourMat ? `${formatNumber(flourMat.currentStock)} kg Flour` : `${rawMaterials.length} Items`}
          </div>
          <div className="text-xs text-slate-500">
            {oilMat ? `Oil: ${formatNumber(oilMat.currentStock)} L` : ''}{' '}
            {pouchMat ? `· Pouches: ${formatNumber(pouchMat.currentStock)} pcs` : ''}
          </div>
        </div>

        <div className="erp-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Finished Goods Stock
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono-num">
            {formatNumber(totalFinishedPackets)} packets
          </div>
          <div className="text-xs text-slate-500">
            {murukkuProduct
              ? `${murukkuProduct.name}: ${formatNumber(murukkuProduct.currentStock)} pkts`
              : `${products.length} active SKUs`}
          </div>
        </div>

        <div className="erp-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Production Variance Alerts (&gt;3%)
            </span>
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                varianceAlerts.length > 0
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              <Factory className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`text-2xl font-bold font-mono-num ${
              varianceAlerts.length > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {varianceAlerts.length} Flagged Batch{varianceAlerts.length === 1 ? '' : 'es'}
          </div>
          <div className="text-xs text-slate-500">
            {latestRun
              ? `Latest yield variance: ${latestRun.yieldVariancePct > 0 ? '+' : ''}${latestRun.yieldVariancePct}%`
              : 'No batches recorded yet'}
          </div>
        </div>
      </div>

      {/* Actionable Alerts Strip */}
      {(varianceAlerts.length > 0 || insufficientOrders.length > 0) && (
        <div className="erp-card divide-y divide-slate-200 overflow-hidden">
          {varianceAlerts.map((run) => {
            const flaggedMaterials = run.materialsUsed.filter((m) => m.isFlagged);
            return (
              <div
                key={run.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/60"
              >
                <div className="flex items-start sm:items-center gap-3 text-sm">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                  <div>
                    <span className="font-semibold text-slate-900">
                      {run.batchNo} ({run.productName})
                    </span>
                    <span className="text-slate-700">
                      {' '}
                      — Yield variance{' '}
                      <span className="font-mono-num font-semibold text-rose-600">
                        {run.yieldVariancePct}%
                      </span>
                      {flaggedMaterials.length > 0 && (
                        <>
                          {' '}
                          · Flagged materials:{' '}
                          {flaggedMaterials
                            .map(
                              (m) =>
                                `${m.materialName.split('(')[0].trim()} (${
                                  m.variancePct > 0 ? '+' : ''
                                }${m.variancePct}%)`
                            )
                            .join(', ')}
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('production')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Inspect Batch →
                </button>
              </div>
            );
          })}
          {insufficientOrders.map((ord) => (
            <div
              key={ord.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-rose-50/60"
            >
              <div className="flex items-start sm:items-center gap-3 text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-semibold text-slate-900">
                    {ord.orderNo} ({ord.customerName} · {ord.customerState})
                  </span>
                  <span className="text-slate-700">
                    {' '}
                    — Insufficient stock of{' '}
                    <span className="font-mono-num font-semibold text-rose-600">
                      {ord.shortageQty} packets
                    </span>{' '}
                    for {ord.productName} ({ord.quantity} requested)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sales-billing')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Resolve Order →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="erp-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Sales Orders, GST Billing &amp; Collections
            </h2>
            <p className="text-xs text-slate-500">
              Comparison of order value vs invoiced and collected INR
            </p>
          </div>
          <div className="h-64 w-full">
            {salesChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={salesChartData}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="OrderValue" name="Order Total" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Invoiced" name="Invoiced" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Collected" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No sales orders recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="erp-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Production Material Consumption (Planned vs Actual)
            </h2>
            <p className="text-xs text-slate-500">
              {latestRun
                ? `${latestRun.batchNo} · ${latestRun.productName} (${latestRun.actualGoodOutput}/${latestRun.plannedOutput} pkts)`
                : 'Raw material planned vs issued quantities'}
            </p>
          </div>
          <div className="h-64 w-full">
            {productionChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={productionChartData}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="material" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Planned" name="Standard BOM" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" name="Actual Issued" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No production runs recorded yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Benchmark Audit Verification Panel */}
      <div className="erp-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-blue-50/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Benchmark Scenario Verification
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAuditMatrix((v) => !v)}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            {showAuditMatrix ? 'Hide Details' : 'Show Details'}
          </button>
        </div>
        {showAuditMatrix && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-slate-200">
            {benchmarkChecks.map((item) => (
              <div
                key={item.label}
                className={`p-4 flex flex-col justify-between gap-1.5 ${
                  item.pass ? 'bg-emerald-50/25' : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">{item.label}</span>
                  {item.pass && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                </div>
                <div className="text-sm font-semibold font-mono-num text-slate-900">
                  {item.actual}
                </div>
                <div className="text-[11px] text-slate-500">
                  Expected: <span className="font-mono-num">{item.expected}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Inventory & Audit Snapshot Table */}
      <div className="erp-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Current Stock Position ({filteredStockRows.length} items)
            </h2>
            <p className="text-xs text-slate-500">
              Live balances synchronized across purchases, production, and sales dispatch
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                placeholder="Filter item or SKU..."
                className="erp-input pl-8 py-1.5 text-xs w-48"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Stock Ledger →
            </button>
          </div>
        </div>
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th className="pl-5">Code / SKU</th>
                <th>Item Name</th>
                <th>Category</th>
                <th className="text-right">Opening</th>
                <th className="text-right">Current Stock</th>
                <th className="text-right pr-5">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredStockRows.map((row) => (
                <tr key={row.id}>
                  <td className="pl-5 font-mono-num text-xs text-slate-600">
                    {row.code}
                  </td>
                  <td className="font-medium text-slate-900">{row.name}</td>
                  <td className="text-slate-600">{row.categoryLabel}</td>
                  <td className="text-right font-mono-num text-slate-600">
                    {formatNumber(row.opening)} {row.unit}
                  </td>
                  <td className="text-right font-mono-num font-semibold text-slate-900">
                    {formatNumber(row.current)} {row.unit}
                  </td>
                  <td className="text-right pr-5 text-xs font-semibold">
                    {row.low ? (
                      <span className="text-amber-600">
                        {row.categoryLabel === 'Finished Good'
                          ? 'Out of Stock'
                          : 'Low Stock'}
                      </span>
                    ) : (
                      <span className="text-emerald-600">Normal</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredStockRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                    No matching stock items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
