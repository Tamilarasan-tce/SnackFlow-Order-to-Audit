import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { ErpDataset } from '../hooks/useErpData';
import { addMoney, formatINR, formatNumber, multiplyMoney } from '../utils/math';

interface ReportsViewProps {
  data: ErpDataset;
}

type ReportTab =
  | 'sales'
  | 'stock'
  | 'production'
  | 'gst'
  | 'payments'
  | 'costing';

function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsView({ data }: ReportsViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');

  const totalCgst = addMoney(...data.invoices.map((i) => i.cgst));
  const totalSgst = addMoney(...data.invoices.map((i) => i.sgst));
  const totalIgst = addMoney(...data.invoices.map((i) => i.igst));
  const totalTaxable = addMoney(...data.invoices.map((i) => i.subtotal));
  const totalBilled = addMoney(...data.invoices.map((i) => i.totalAmount));
  const totalPaid = addMoney(...data.invoices.map((i) => i.paidAmount));
  const totalOutstanding = addMoney(...data.invoices.map((i) => i.outstandingAmount));

  const handleDownloadCsv = () => {
    if (activeTab === 'sales') {
      exportCsv(
        'sales_register.csv',
        ['Invoice No', 'Date', 'Customer', 'State', 'Product', 'Qty', 'Subtotal', 'CGST', 'SGST', 'IGST', 'Total'],
        data.invoices.map((i) => [
          i.invoiceNo,
          i.invoiceDate,
          i.customerName,
          i.customerState,
          i.productName,
          i.quantity,
          i.subtotal,
          i.cgst,
          i.sgst,
          i.igst,
          i.totalAmount,
        ])
      );
    } else if (activeTab === 'stock') {
      exportCsv(
        'stock_report.csv',
        ['Code/SKU', 'Item', 'Category', 'Unit', 'Opening', 'Closing', 'Rate', 'Value'],
        [
          ...data.materials.map((m) => [
            m.code,
            m.name,
            m.category,
            m.unit,
            m.openingStock,
            m.currentStock,
            m.unitCost,
            multiplyMoney(m.currentStock, m.unitCost),
          ]),
          ...data.products.map((p) => [
            p.sku,
            p.name,
            'finished_good',
            p.unit,
            p.openingStock,
            p.currentStock,
            p.sellingPrice,
            multiplyMoney(p.currentStock, p.sellingPrice),
          ]),
        ]
      );
    } else if (activeTab === 'production') {
      exportCsv(
        'production_report.csv',
        ['Batch No', 'Date', 'Product', 'Planned', 'Good Output', 'Yield Variance %', 'Damaged Pouches', 'Flagged'],
        data.productionRuns.map((r) => [
          r.batchNo,
          r.runDate,
          r.productName,
          r.plannedOutput,
          r.actualGoodOutput,
          r.yieldVariancePct,
          r.damagedPouches,
          r.hasVarianceAlert ? 'YES' : 'NO',
        ])
      );
    } else if (activeTab === 'gst') {
      exportCsv(
        'gst_summary.csv',
        ['Supply Type', 'Invoices', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total GST'],
        [
          [
            'Intra-State (Tamil Nadu)',
            data.invoices.filter((i) => i.igst === 0).length,
            addMoney(...data.invoices.filter((i) => i.igst === 0).map((i) => i.subtotal)),
            totalCgst,
            totalSgst,
            0,
            addMoney(totalCgst, totalSgst),
          ],
          [
            'Inter-State (Other States)',
            data.invoices.filter((i) => i.igst > 0).length,
            addMoney(...data.invoices.filter((i) => i.igst > 0).map((i) => i.subtotal)),
            0,
            0,
            totalIgst,
            totalIgst,
          ],
        ]
      );
    } else if (activeTab === 'payments') {
      exportCsv(
        'payment_report.csv',
        ['Invoice No', 'Customer', 'Invoice Total', 'Paid', 'Outstanding', 'Status'],
        data.invoices.map((i) => [
          i.invoiceNo,
          i.customerName,
          i.totalAmount,
          i.paidAmount,
          i.outstandingAmount,
          i.paymentStatus,
        ])
      );
    } else {
      exportCsv(
        'cost_per_packet.csv',
        ['Batch No', 'Product', 'Good Output', 'Material Cost', 'Labour Cost', 'Gas & Power', 'Total Cost', 'Cost Per Packet'],
        data.productionRuns.map((r) => [
          r.batchNo,
          r.productName,
          r.actualGoodOutput,
          r.materialCost,
          r.labourCost,
          r.gasPowerCost,
          r.totalBatchCost,
          r.costPerPacket,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="erp-segmented">
          {(
            [
              ['sales', 'Sales Register'],
              ['stock', 'Stock Report'],
              ['production', 'Production Report'],
              ['gst', 'GST Summary'],
              ['payments', 'Payment Report'],
              ['costing', 'Cost per Packet'],
            ] as [ReportTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`erp-segmented-btn ${
                activeTab === id ? 'erp-segmented-btn-active' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="erp-btn-secondary text-xs self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 1. SALES REGISTER */}
      {activeTab === 'sales' && (
        <div className="erp-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Sales Register</h2>
            <span className="text-xs font-mono-num text-slate-600">
              Total Billed: <strong className="text-slate-900">{formatINR(totalBilled)}</strong>
            </span>
          </div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="pl-5">Invoice No</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>State</th>
                  <th>Product</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Taxable</th>
                  <th className="text-right">Total GST</th>
                  <th className="text-right pr-5">Invoice Total</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                      {i.invoiceNo}
                    </td>
                    <td className="font-mono-num text-xs text-slate-600">{i.invoiceDate}</td>
                    <td className="font-medium text-slate-900">{i.customerName}</td>
                    <td className="text-slate-600">{i.customerState}</td>
                    <td className="text-slate-700">{i.productName}</td>
                    <td className="text-right font-mono-num text-slate-900">
                      {formatNumber(i.quantity)}
                    </td>
                    <td className="text-right font-mono-num text-slate-700">
                      {formatINR(i.subtotal)}
                    </td>
                    <td className="text-right font-mono-num text-slate-700">
                      {formatINR(addMoney(i.cgst, i.sgst, i.igst))}
                    </td>
                    <td className="text-right pr-5 font-mono-num font-semibold text-slate-900">
                      {formatINR(i.totalAmount)}
                    </td>
                  </tr>
                ))}
                {data.invoices.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-sm text-slate-400">
                      No invoiced sales recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. STOCK REPORT */}
      {activeTab === 'stock' && (
        <div className="erp-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Consolidated Closing Stock Valuation Report
            </h2>
          </div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="pl-5">Code / SKU</th>
                  <th>Item Description</th>
                  <th>Category</th>
                  <th className="text-right">Opening Stock</th>
                  <th className="text-right">Closing Stock</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right pr-5">Valuation</th>
                </tr>
              </thead>
              <tbody>
                {data.materials.map((m) => (
                  <tr key={m.id}>
                    <td className="pl-5 font-mono-num text-xs text-slate-600">{m.code}</td>
                    <td className="font-medium text-slate-900">{m.name}</td>
                    <td className="text-slate-600">
                      {m.category === 'raw_material' ? 'Raw Material' : 'Packaging'}
                    </td>
                    <td className="text-right font-mono-num text-slate-600">
                      {formatNumber(m.openingStock)} {m.unit}
                    </td>
                    <td className="text-right font-mono-num font-semibold text-slate-900">
                      {formatNumber(m.currentStock)} {m.unit}
                    </td>
                    <td className="text-right font-mono-num text-slate-600">
                      {formatINR(m.unitCost)}
                    </td>
                    <td className="text-right pr-5 font-mono-num font-medium text-slate-900">
                      {formatINR(multiplyMoney(m.currentStock, m.unitCost))}
                    </td>
                  </tr>
                ))}
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td className="pl-5 font-mono-num text-xs text-slate-600">{p.sku}</td>
                    <td className="font-medium text-slate-900">{p.name}</td>
                    <td className="text-slate-600">Finished Good</td>
                    <td className="text-right font-mono-num text-slate-600">
                      {formatNumber(p.openingStock)} {p.unit}
                    </td>
                    <td className="text-right font-mono-num font-semibold text-slate-900">
                      {formatNumber(p.currentStock)} {p.unit}
                    </td>
                    <td className="text-right font-mono-num text-slate-600">
                      {formatINR(p.sellingPrice)}
                    </td>
                    <td className="text-right pr-5 font-mono-num font-medium text-slate-900">
                      {formatINR(multiplyMoney(p.currentStock, p.sellingPrice))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. PRODUCTION REPORT */}
      {activeTab === 'production' && (
        <div className="erp-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Production Yield &amp; Material Consumption Variance Report
            </h2>
          </div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="pl-5">Batch No</th>
                  <th>Product</th>
                  <th className="text-right">Planned</th>
                  <th className="text-right">Good Output</th>
                  <th className="text-right">Yield Var.</th>
                  <th className="text-right">Damaged Pouches</th>
                  <th className="pr-5">Material Variances</th>
                </tr>
              </thead>
              <tbody>
                {data.productionRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                      {run.batchNo}
                    </td>
                    <td className="font-medium text-slate-900">{run.productName}</td>
                    <td className="text-right font-mono-num text-slate-700">
                      {run.plannedOutput}
                    </td>
                    <td className="text-right font-mono-num font-semibold text-slate-900">
                      {run.actualGoodOutput}
                    </td>
                    <td
                      className={`text-right font-mono-num font-semibold ${
                        Math.abs(run.yieldVariancePct) > 3
                          ? 'text-rose-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {run.yieldVariancePct > 0 ? '+' : ''}
                      {run.yieldVariancePct}%
                    </td>
                    <td className="text-right font-mono-num text-slate-700">
                      {run.damagedPouches} pcs
                    </td>
                    <td className="pr-5 text-xs text-slate-600 space-y-0.5">
                      {run.materialsUsed.map((m) => (
                        <div key={m.materialId} className="flex justify-between gap-4">
                          <span>{m.materialName.split('(')[0].trim()}</span>
                          <span
                            className={`font-mono-num ${
                              m.isFlagged ? 'text-rose-600 font-semibold' : ''
                            }`}
                          >
                            {m.actualQty}/{m.plannedQty} {m.unit} ({m.variancePct > 0 ? '+' : ''}
                            {m.variancePct}%)
                          </span>
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. GST SUMMARY */}
      {activeTab === 'gst' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Taxable Value</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
                {formatINR(totalTaxable)}
              </div>
            </div>
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/50 p-4">
              <div className="text-xs font-medium text-blue-800">CGST (2.5% Intra-State)</div>
              <div className="text-xl font-bold font-mono-num text-blue-700 mt-1">
                {formatINR(totalCgst)}
              </div>
            </div>
            <div className="rounded-lg border border-sky-200/80 bg-sky-50/50 p-4">
              <div className="text-xs font-medium text-sky-800">SGST (2.5% Intra-State)</div>
              <div className="text-xl font-bold font-mono-num text-sky-700 mt-1">
                {formatINR(totalSgst)}
              </div>
            </div>
            <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/50 p-4">
              <div className="text-xs font-medium text-indigo-800">IGST (5% Inter-State)</div>
              <div className="text-xl font-bold font-mono-num text-indigo-700 mt-1">
                {formatINR(totalIgst)}
              </div>
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                GST Output Tax Breakdown by Invoice
              </h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Invoice</th>
                    <th>Customer GSTIN</th>
                    <th>Place of Supply</th>
                    <th className="text-right">Taxable</th>
                    <th className="text-right">CGST</th>
                    <th className="text-right">SGST</th>
                    <th className="text-right pr-5">IGST</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                        {i.invoiceNo}
                      </td>
                      <td className="font-mono-num text-xs text-slate-600">
                        {i.customerGstin}
                      </td>
                      <td className="text-slate-700">{i.customerState}</td>
                      <td className="text-right font-mono-num text-slate-900">
                        {formatINR(i.subtotal)}
                      </td>
                      <td className="text-right font-mono-num text-slate-700">
                        {formatINR(i.cgst)}
                      </td>
                      <td className="text-right font-mono-num text-slate-700">
                        {formatINR(i.sgst)}
                      </td>
                      <td className="text-right pr-5 font-mono-num text-slate-700">
                        {formatINR(i.igst)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. PAYMENT REPORT */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/45 p-4">
              <div className="text-xs font-medium text-blue-800">Total Invoiced</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
                {formatINR(totalBilled)}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-4">
              <div className="text-xs font-medium text-emerald-800">Total Collected</div>
              <div className="text-xl font-bold font-mono-num text-emerald-700 mt-1">
                {formatINR(totalPaid)}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-4">
              <div className="text-xs font-medium text-amber-800">Total Outstanding Balance</div>
              <div className="text-xl font-bold font-mono-num text-amber-700 mt-1">
                {formatINR(totalOutstanding)}
              </div>
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Receivables &amp; Payment Aging Summary
              </h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Invoice No</th>
                    <th>Customer</th>
                    <th className="text-right">Billed</th>
                    <th className="text-right">Collected</th>
                    <th className="text-right">Outstanding</th>
                    <th className="text-right pr-5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                        {i.invoiceNo}
                      </td>
                      <td className="font-medium text-slate-900">{i.customerName}</td>
                      <td className="text-right font-mono-num text-slate-900">
                        {formatINR(i.totalAmount)}
                      </td>
                      <td className="text-right font-mono-num font-medium text-emerald-600">
                        {formatINR(i.paidAmount)}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-amber-600">
                        {formatINR(i.outstandingAmount)}
                      </td>
                      <td className="text-right pr-5 text-xs font-medium capitalize text-slate-700">
                        {i.paymentStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. COST PER PACKET */}
      {activeTab === 'costing' && (
        <div className="erp-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Batch Costing &amp; Cost per Packet Audit
            </h2>
            <p className="text-xs text-slate-500">
              Includes actual raw material + packaging cost, Labour, and Gas &amp; Power divided by good output packets
            </p>
          </div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="pl-5">Batch No</th>
                  <th>Product</th>
                  <th className="text-right">Good Output</th>
                  <th className="text-right">Material Cost</th>
                  <th className="text-right">Labour</th>
                  <th className="text-right">Gas &amp; Power</th>
                  <th className="text-right">Total Cost</th>
                  <th className="text-right pr-5">Cost / Packet</th>
                </tr>
              </thead>
              <tbody>
                {data.productionRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                      {run.batchNo}
                    </td>
                    <td className="font-medium text-slate-900">{run.productName}</td>
                    <td className="text-right font-mono-num text-slate-900">
                      {run.actualGoodOutput} pkts
                    </td>
                    <td className="text-right font-mono-num text-slate-700">
                      {formatINR(run.materialCost)}
                    </td>
                    <td className="text-right font-mono-num text-slate-700">
                      {formatINR(run.labourCost)}
                    </td>
                    <td className="text-right font-mono-num text-slate-700">
                      {formatINR(run.gasPowerCost)}
                    </td>
                    <td className="text-right font-mono-num font-semibold text-slate-900">
                      {formatINR(run.totalBatchCost)}
                    </td>
                    <td className="text-right pr-5 font-mono-num font-bold text-blue-600">
                      {formatINR(run.costPerPacket)}
                    </td>
                  </tr>
                ))}
                {data.productionRuns.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-sm text-slate-400">
                      No production batches recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
